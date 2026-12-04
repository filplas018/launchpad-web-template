from typing import Any, cast

from sqlalchemy import CursorResult, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.forms.models import ContactSubmission


class ContactSubmissionRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self, *, location_id: int | None, name: str, email: str, phone: str, message: str
    ) -> ContactSubmission:
        submission = ContactSubmission(
            location_id=location_id, name=name, email=email, phone=phone, message=message
        )
        self.session.add(submission)
        # Commit hned: zpráva musí být uložená dřív, než se zkusí odeslat e-mail
        await self.session.commit()
        return submission

    async def delete_older_than(self, *, years: int) -> int:
        """Smaže zprávy starší než `years` let (podle času databáze) a vrátí jejich počet."""
        result = await self.session.execute(
            delete(ContactSubmission).where(
                ContactSubmission.created_at < func.now() - func.make_interval(years)
            )
        )
        await self.session.commit()
        return cast(CursorResult[Any], result).rowcount
