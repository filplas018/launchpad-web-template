"""Fixtures: skutečný PostgreSQL (schéma `app`) a Redis z TEST_DATABASE_URL, TEST_REDIS_URL.

Testy smí běžet jen proti VYHRAZENÉ testovací databázi a Redisu: na začátku i na konci smažou
všechny tabulky ve schématu `app` a vyprázdní databázi Redisu. Stačí jim role `app` (vlastník
schématu `app`), superuser práva nepotřebují.
"""

import logging
import os
from collections.abc import AsyncIterator, Iterator

import pytest
import structlog
from aiosmtpd.controller import Controller
from httpx import AsyncClient
from redis.asyncio import Redis
from sqlalchemy import MetaData, text
from sqlalchemy import create_engine as create_sync_engine
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.core.db import APP_SCHEMA, Base, create_engine, create_sessionmaker
from app.core.redis_client import create_redis
from app.modules.forms import models as forms_models  # noqa: F401  (registrace tabulek)
from tests.support import (
    RecordingEmailSender,
    SmtpInbox,
    SmtpServer,
    free_port,
    make_app,
    make_client,
)


def _required_env(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        pytest.fail(f"Chybí proměnná prostředí {name} (testovací PostgreSQL / Redis)")
    return value


@pytest.fixture(scope="session")
def database_url() -> str:
    return _required_env("TEST_DATABASE_URL")


@pytest.fixture(scope="session")
def redis_url() -> str:
    return _required_env("TEST_REDIS_URL")


def _drop_app_schema_tables(database_url: str) -> None:
    # Reflexe místo Base.metadata: smaže i alembic_version po případném testu migrací
    engine = create_sync_engine(database_url)
    with engine.begin() as connection:
        existing = MetaData(schema=APP_SCHEMA)
        existing.reflect(connection)
        existing.drop_all(connection)
    engine.dispose()


@pytest.fixture(scope="session")
def _database_schema(database_url: str) -> Iterator[None]:
    _drop_app_schema_tables(database_url)
    engine = create_sync_engine(database_url)
    with engine.begin() as connection:
        Base.metadata.create_all(connection)
    engine.dispose()
    yield
    _drop_app_schema_tables(database_url)


@pytest.fixture
async def engine(_database_schema: None, database_url: str) -> AsyncIterator[AsyncEngine]:
    engine = create_engine(database_url)
    async with engine.begin() as connection:
        await connection.execute(text("TRUNCATE app.contact_submissions RESTART IDENTITY"))
    yield engine
    await engine.dispose()


@pytest.fixture
async def session(engine: AsyncEngine) -> AsyncIterator[AsyncSession]:
    async with create_sessionmaker(engine)() as session:
        yield session


@pytest.fixture
async def redis(redis_url: str) -> AsyncIterator[Redis]:
    client = create_redis(redis_url)
    await client.flushdb()
    yield client
    await client.flushdb()
    await client.aclose()


@pytest.fixture
def email_sender() -> RecordingEmailSender:
    return RecordingEmailSender()


@pytest.fixture
async def client(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> AsyncIterator[AsyncClient]:
    async with make_client(make_app(engine, redis, email_sender)) as client:
        yield client


@pytest.fixture
def smtp_server() -> Iterator[SmtpServer]:
    inbox = SmtpInbox()
    port = free_port()
    controller = Controller(inbox, hostname="127.0.0.1", port=port)
    controller.start()
    yield SmtpServer(host="127.0.0.1", port=port, inbox=inbox)
    controller.stop()


@pytest.fixture
def restore_logging() -> Iterator[None]:
    """Po testu vrátí globální nastavení logování změněné `configure_logging()`."""
    root = logging.getLogger()
    saved_root = (root.handlers[:], root.level)
    saved_uvicorn = {
        name: (logging.getLogger(name).handlers[:], logging.getLogger(name).propagate)
        for name in ("uvicorn", "uvicorn.error")
    }
    access_disabled = logging.getLogger("uvicorn.access").disabled
    yield
    structlog.reset_defaults()
    root.handlers, root.level = saved_root
    for name, (handlers, propagate) in saved_uvicorn.items():
        logging.getLogger(name).handlers = handlers
        logging.getLogger(name).propagate = propagate
    logging.getLogger("uvicorn.access").disabled = access_disabled
