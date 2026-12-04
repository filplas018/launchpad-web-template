"""Sdílené prostředky aplikace (pool DB, Redis, HTTP klient, e-mail) s životností procesu.

Vznikají v lifespan FastAPI a ukládají se do `app.state.resources`; závislosti v
`app.core.dependencies` je z něj předávají endpointům.
"""

from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import dataclass

import httpx
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.core.config import Settings
from app.core.db import create_engine, create_sessionmaker
from app.core.email.factory import build_email_sender
from app.core.email.message import EmailSender
from app.core.redis_client import create_redis

HTTP_TIMEOUT_SECONDS = 10


@dataclass(frozen=True)
class AppResources:
    settings: Settings
    engine: AsyncEngine
    sessionmaker: async_sessionmaker[AsyncSession]
    redis: Redis
    # Sdílený HTTP klient (Brevo, Directus) – jeden pool spojení pro celý proces
    http_client: httpx.AsyncClient
    email_sender: EmailSender


@asynccontextmanager
async def open_resources(settings: Settings) -> AsyncIterator[AppResources]:
    async with AsyncExitStack() as stack:
        engine = create_engine(str(settings.database_url))
        stack.push_async_callback(engine.dispose)
        redis = create_redis(str(settings.redis_url))
        stack.push_async_callback(redis.aclose)
        http_client = await stack.enter_async_context(
            httpx.AsyncClient(timeout=HTTP_TIMEOUT_SECONDS)
        )
        yield AppResources(
            settings=settings,
            engine=engine,
            sessionmaker=create_sessionmaker(engine),
            redis=redis,
            http_client=http_client,
            email_sender=build_email_sender(settings, http_client),
        )
