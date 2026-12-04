"""SQLAlchemy 2.0 (async, psycopg 3) – deklarativní základ a továrna na engine.

Tabulky FastAPI žijí výhradně ve schématu `app` (schéma `public` patří Directusu), proto má
`MetaData` pevné `schema="app"`. Pojmenování constraintů je deterministické, aby se názvy
v migracích Alembicu neměnily mezi prostředími.
"""

from sqlalchemy import MetaData
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

APP_SCHEMA = "app"

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(schema=APP_SCHEMA, naming_convention=NAMING_CONVENTION)


def create_engine(database_url: str) -> AsyncEngine:
    # Malý pool: backend má mem_limit 256m a Postgres sdílí server s dalšími projekty.
    # pool_pre_ping zachytí spojení přerušená restartem Postgresu (deploy, údržba).
    return create_async_engine(
        database_url,
        pool_size=5,
        max_overflow=5,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 5},
    )


def create_sessionmaker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    # expire_on_commit=False: vrácené objekty jdou číst i po commitu bez dalšího dotazu
    return async_sessionmaker(engine, expire_on_commit=False)
