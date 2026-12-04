"""Mazání zpráv z formulářů starších 3 let (app/modules/forms/retention.py) nad PostgreSQL."""

import asyncio
from contextlib import suppress

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.core.db import create_sessionmaker
from app.modules.forms.models import ContactSubmission
from app.modules.forms.retention import purge_expired_submissions, run_purge_schedule

# Stáří zprávy (interval PostgreSQL) vůči now() databáze – hodiny testu a DB se tak nemohou rozejít
AGES = {"expired": "3 years 1 day", "almost_expired": "3 years -1 day", "fresh": "1 hour"}


async def insert_aged(engine: AsyncEngine, ages: dict[str, str]) -> None:
    async with engine.begin() as connection:
        for name, age in ages.items():
            await connection.execute(
                text(
                    "INSERT INTO app.contact_submissions"
                    " (name, email, phone, message, created_at)"
                    " VALUES (:name, 'jan@example.cz', '', 'Dobrý den',"
                    " now() - CAST(:age AS interval))"
                ),
                {"name": name, "age": age},
            )


async def remaining_names(engine: AsyncEngine) -> list[str]:
    async with create_sessionmaker(engine)() as session:
        return sorted((await session.scalars(select(ContactSubmission.name))).all())


async def test_purge_deletes_only_submissions_older_than_three_years(engine: AsyncEngine) -> None:
    await insert_aged(engine, AGES)

    deleted = await purge_expired_submissions(create_sessionmaker(engine))

    assert deleted == 1
    assert await remaining_names(engine) == ["almost_expired", "fresh"]


async def test_schedule_keeps_purging_after_failed_run(engine: AsyncEngine) -> None:
    await insert_aged(engine, {"expired": AGES["expired"]})
    sessionmaker = create_sessionmaker(engine)
    calls = 0
    # Třetí otevření session = druhý (úspěšný) úklid je za námi; smyčka běží sekvenčně
    second_run_done = asyncio.Event()

    def unavailable_once() -> AsyncSession:
        nonlocal calls
        calls += 1
        if calls == 1:
            raise ConnectionError("databáze nedostupná (test)")
        if calls == 3:
            second_run_done.set()
        return sessionmaker()

    task = asyncio.create_task(run_purge_schedule(unavailable_once, interval_seconds=0))
    try:
        async with asyncio.timeout(5):
            await second_run_done.wait()
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task

    assert await remaining_names(engine) == []
