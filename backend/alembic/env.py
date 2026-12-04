"""Prostředí Alembicu pro schéma `app`.

- Připojení: `DATABASE_URL` (role `app`, `postgresql+psycopg://…`) – migrace běží synchronně
  přes psycopg 3, stejný driver jako aplikace.
- Tabulka verzí je `app.alembic_version` (kontroluje ji i týdenní test obnovy zálohy).
- Autogenerate vidí jen schéma `app`. Ve stejné databázi leží ve `public` tabulky Directusu –
  bez filtru by je autogenerate navrhl smazat.
"""

import os
from collections.abc import Callable
from logging.config import fileConfig
from typing import Literal

from alembic import context
from sqlalchemy import create_engine, pool

from app.core.db import APP_SCHEMA, Base

# Import modelů registruje jejich tabulky v Base.metadata
from app.modules.forms import models as forms_models  # noqa: F401

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata
VERSION_TABLE = "alembic_version"


def make_include_name(default_schema: str | None) -> Callable[..., bool]:
    def include_name(
        name: str | None,
        type_: Literal[
            "schema",
            "table",
            "column",
            "index",
            "unique_constraint",
            "foreign_key_constraint",
        ],
        parent_names: object,
    ) -> bool:
        if type_ == "schema":
            # None = výchozí schéma spojení (podle search_path) – rozhoduje jeho skutečný název
            return (name or default_schema) == APP_SCHEMA
        if type_ == "table":
            # Tabulku verzí Alembic vynechává sám jen pod explicitním schématem; při
            # search_path=app ji vidí i pod výchozím schématem (None) a navrhl by ji smazat
            return name != VERSION_TABLE
        return True

    return include_name


def run_migrations_offline() -> None:
    context.configure(
        url=os.environ["DATABASE_URL"],
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        version_table_schema=APP_SCHEMA,
        include_schemas=True,
        include_name=make_include_name(APP_SCHEMA),
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(os.environ["DATABASE_URL"], poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            version_table_schema=APP_SCHEMA,
            include_schemas=True,
            include_name=make_include_name(connection.dialect.default_schema_name),
        )
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
