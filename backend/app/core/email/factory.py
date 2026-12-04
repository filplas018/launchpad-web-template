"""Výběr e-mailového backendu podle `EMAIL_BACKEND`."""

import httpx

from app.core.config import Settings
from app.core.email.brevo import BrevoEmailSender
from app.core.email.message import EmailSender
from app.core.email.smtp import SmtpEmailSender


def build_email_sender(settings: Settings, http_client: httpx.AsyncClient) -> EmailSender:
    if settings.email_backend == "brevo":
        return BrevoEmailSender(
            client=http_client,
            api_key=settings.brevo_api_key.get_secret_value(),
            from_email=settings.mail_from,
            from_name=settings.mail_from_name,
        )
    return SmtpEmailSender(
        host=settings.smtp_host,
        port=settings.smtp_port,
        from_email=settings.mail_from,
        from_name=settings.mail_from_name,
    )
