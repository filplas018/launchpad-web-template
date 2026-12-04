"""DI wiring – FastAPI závislosti nad prostředky z lifespan (`app.state.resources`).

Testy podstrkují vlastní prostředky přes `app.state.resources`, ne přes monkeypatch modulů.
"""

from collections.abc import AsyncIterator
from typing import Annotated, cast

import httpx
from fastapi import Depends, Request
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.email.message import EmailSender
from app.core.resources import AppResources


def get_resources(request: Request) -> AppResources:
    return cast(AppResources, request.app.state.resources)


ResourcesDep = Annotated[AppResources, Depends(get_resources)]


def get_app_settings(resources: ResourcesDep) -> Settings:
    return resources.settings


async def get_session(resources: ResourcesDep) -> AsyncIterator[AsyncSession]:
    async with resources.sessionmaker() as session:
        yield session


def get_redis(resources: ResourcesDep) -> Redis:
    return resources.redis


def get_http_client(resources: ResourcesDep) -> httpx.AsyncClient:
    return resources.http_client


def get_email_sender(resources: ResourcesDep) -> EmailSender:
    return resources.email_sender


SettingsDep = Annotated[Settings, Depends(get_app_settings)]
SessionDep = Annotated[AsyncSession, Depends(get_session)]
RedisDep = Annotated[Redis, Depends(get_redis)]
HttpClientDep = Annotated[httpx.AsyncClient, Depends(get_http_client)]
EmailSenderDep = Annotated[EmailSender, Depends(get_email_sender)]
