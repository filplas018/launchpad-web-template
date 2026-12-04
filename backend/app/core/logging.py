"""Strukturované logování přes structlog.

- `local`: barevná konzole pro čtení v `docker compose logs`,
- jinak JSON na řádek (`docker logs <slug>_backend | jq`).

Logy uvicornu (stdlib `logging`) procházejí stejným rendererem, aby byl výstup jednotný.
Access log uvicornu je vypnutý: s `--proxy-headers` by do logu zapisoval skutečnou IP klienta
(GDPR, README kap. 4). Místo něj loguje `RequestLogMiddleware` metodu, cestu, status a dobu
odezvy – bez IP a bez query stringu. Aplikace do logů nikdy nedává e-maily ani obsah formulářů.
"""

import logging
import sys
import time
from typing import TextIO

import structlog
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config import Environment


def configure_logging(environment: Environment, stream: TextIO | None = None) -> None:
    output = stream or sys.stdout
    shared_processors: list[structlog.typing.Processor] = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
    ]
    renderer: structlog.typing.Processor
    if environment == "local":
        # plain_traceback: formatter z rich/better-exceptions by vypsal i lokální proměnné
        renderer = structlog.dev.ConsoleRenderer(
            colors=True, exception_formatter=structlog.dev.plain_traceback
        )
    else:
        # Traceback jako strukturovaný seznam rámců – jeden řádek JSON i pro výjimky.
        # Bez lokálních proměnných: obsahovaly by data formuláře (jméno, e-mail, zprávu).
        shared_processors.append(
            structlog.processors.ExceptionRenderer(
                structlog.tracebacks.ExceptionDictTransformer(show_locals=False)
            )
        )
        renderer = structlog.processors.JSONRenderer()

    structlog.configure(
        processors=[*shared_processors, renderer],
        wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
        logger_factory=structlog.WriteLoggerFactory(file=output),
        cache_logger_on_first_use=False,
    )

    handler = logging.StreamHandler(output)
    handler.setFormatter(
        structlog.stdlib.ProcessorFormatter(
            foreign_pre_chain=shared_processors,
            processors=[structlog.stdlib.ProcessorFormatter.remove_processors_meta, renderer],
        )
    )
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.INFO)
    for name in ("uvicorn", "uvicorn.error"):
        uvicorn_logger = logging.getLogger(name)
        uvicorn_logger.handlers = []
        uvicorn_logger.propagate = True
    logging.getLogger("uvicorn.access").disabled = True


class RequestLogMiddleware:
    """Zaloguje každý HTTP požadavek (metoda, cesta, status, doba) – bez IP a query stringu."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.logger = structlog.get_logger("app.request")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = time.perf_counter()
        # Nezachycená výjimka skončí jako 500 (ServerErrorMiddleware je vně tohoto middlewaru)
        status_code = 500

        async def send_wrapper(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            self.logger.info(
                "request",
                method=scope["method"],
                path=scope["path"],
                status=status_code,
                duration_ms=round((time.perf_counter() - started) * 1000, 1),
            )
