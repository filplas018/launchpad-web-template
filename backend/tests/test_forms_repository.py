from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

from app.core.db import create_sessionmaker
from app.modules.forms.models import ContactSubmission
from app.modules.forms.repository import ContactSubmissionRepository


async def test_create_persists_submission(session: AsyncSession, engine: AsyncEngine) -> None:
    repository = ContactSubmissionRepository(session)

    submission = await repository.create(
        location_id=2,
        name="Jan Novák",
        email="jan@example.cz",
        phone="+420 777 123 456",
        message="Dobrý den",
    )

    assert submission.id == 1
    # created_at doplní databáze (server_default) a vrátí ho v INSERT … RETURNING
    assert abs(datetime.now(UTC) - submission.created_at) < timedelta(minutes=1)

    # Ověření z jiné session = záznam je skutečně commitnutý
    async with create_sessionmaker(engine)() as other_session:
        rows = (await other_session.scalars(select(ContactSubmission))).all()
    assert [
        (row.id, row.location_id, row.name, row.email, row.phone, row.message) for row in rows
    ] == [(1, 2, "Jan Novák", "jan@example.cz", "+420 777 123 456", "Dobrý den")]


async def test_create_assigns_increasing_ids(session: AsyncSession) -> None:
    repository = ContactSubmissionRepository(session)

    first = await repository.create(
        location_id=None, name="A", email="a@example.cz", phone="", message="1"
    )
    second = await repository.create(
        location_id=1, name="B", email="b@example.cz", phone="", message="2"
    )

    assert second.id > first.id
