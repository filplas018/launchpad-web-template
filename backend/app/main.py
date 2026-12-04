"""Vstupní bod: `uvicorn app.main:app` (viz Dockerfile).

Import modulu nesmí číst prostředí – `create_app()` používá i export OpenAPI bez secretů.
Nastavení, logování, Sentry a připojení k DB/Redisu vznikají až v lifespan.
"""

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, suppress

from fastapi import APIRouter, FastAPI
from fastapi.routing import APIRoute

from app.core.config import get_settings
from app.core.logging import RequestLogMiddleware, configure_logging
from app.core.resources import open_resources
from app.core.sentry import init_sentry
from app.modules.forms.retention import run_purge_schedule
from app.modules.forms.router import router as forms_router
from app.modules.health.router import router as health_router


def _hide_docs(app: FastAPI) -> None:
    """Odebere dokumentaci API (/api/docs, /api/openapi.json) – na produkci by komukoli
    ukazovala všechny endpointy. Routy vznikají v `create_app()` bez prostředí (export OpenAPI),
    proto se odebírají až při startu."""
    hidden = {app.docs_url, app.openapi_url, app.swagger_ui_oauth2_redirect_url}
    app.router.routes[:] = [
        route for route in app.router.routes if getattr(route, "path", None) not in hidden
    ]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    configure_logging(settings.environment)
    init_sentry(settings.sentry_dsn, settings.environment)
    if settings.environment == "production":
        _hide_docs(app)
    async with open_resources(settings) as resources:
        app.state.resources = resources
        purge = asyncio.create_task(run_purge_schedule(resources.sessionmaker))
        try:
            yield
        finally:
            purge.cancel()
            with suppress(asyncio.CancelledError):
                await purge


def _operation_id(route: APIRoute) -> str:
    # Stabilní operationId z názvu routy místo automatického `<funkce>_<cesta>_<metoda>`
    return route.name


def create_app() -> FastAPI:
    app = FastAPI(
        title="Launchpad API",
        version="1.0.0",
        lifespan=lifespan,
        # Caddy posílá na backend jen /api/* – dokumentace musí ležet pod stejným prefixem
        openapi_url="/api/openapi.json",
        docs_url="/api/docs",
        redoc_url=None,
        generate_unique_id_function=_operation_id,
    )
    app.add_middleware(RequestLogMiddleware)

    api = APIRouter(prefix="/api")
    api.include_router(health_router)
    api.include_router(forms_router)
    app.include_router(api)
    return app


app = create_app()
