"""Společné rozhraní e-mailových backendů (SMTP pro Mailpit, Brevo API pro produkci)."""

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    text: str
    reply_to: str | None = None


class EmailSendError(Exception):
    """Odeslání e-mailu selhalo.

    Zpráva výjimky nesmí obsahovat adresy ani obsah e-mailu – končí v logu a v Sentry.
    """


class EmailSender(Protocol):
    async def send(self, message: EmailMessage) -> None:
        """Odešle e-mail, při jakémkoliv selhání vyhodí `EmailSendError`."""
        ...
