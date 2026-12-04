"""Kontaktní formulář: honeypot → Turnstile → uložení do DB → notifikační e-mail příjemci z bloku.

Selhání e-mailu (výpadek Brevo/SMTP) odesílatel nepozná: zpráva je v té chvíli už uložená
v `app.contact_submissions`, takže se neztratí, a opakované odeslání formuláře by jen vytvořilo
duplicitu. Chyba se zaloguje a pošle do Sentry, aby se notifikace dala dohledat a doručit ručně.
"""

import sentry_sdk
import structlog

from app.core.email.message import EmailMessage, EmailSender, EmailSendError
from app.modules.forms.recipients import RecipientResolver
from app.modules.forms.repository import ContactSubmissionRepository
from app.modules.forms.schemas import ContactForm
from app.modules.forms.turnstile import TurnstileUnavailable, TurnstileVerifier

NOTIFICATION_SUBJECT = "Nová zpráva z webu"

# Do logu jde jen ID záznamu a místa – nikdy jméno, e-mail, telefon ani text zprávy (README kap. 4)
logger = structlog.get_logger(__name__)


class VerificationFailed(Exception):
    """Cloudflare Turnstile token odmítl (bot, prošlý nebo už použitý token)."""


class ContactService:
    def __init__(
        self,
        repository: ContactSubmissionRepository,
        email_sender: EmailSender,
        recipients: RecipientResolver,
        turnstile: TurnstileVerifier | None = None,
    ) -> None:
        self.repository = repository
        self.email_sender = email_sender
        self.recipients = recipients
        # None = Turnstile vypnutý (prázdný TURNSTILE_SECRET_KEY), chrání jen honeypot a rate limit
        self.turnstile = turnstile

    @staticmethod
    def build_notification(form: ContactForm, recipient: str) -> EmailMessage:
        lines = [f"Jméno: {form.name}", f"E-mail: {form.email}"]
        if form.phone:
            lines.append(f"Telefon: {form.phone}")
        return EmailMessage(
            to=recipient,
            subject=NOTIFICATION_SUBJECT,
            text="\n".join(lines) + f"\n\n{form.message}\n",
            # Odpověď z poštovního klienta jde rovnou odesílateli formuláře
            reply_to=form.email,
        )

    async def submit(self, form: ContactForm, remote_ip: str | None = None) -> None:
        # Honeypot před Turnstile: zjevný bot dostane úspěch hned, bez dotazu na Cloudflare
        if form.is_spam:
            logger.info("contact_form_honeypot_triggered")
            return
        if self.turnstile is not None:
            try:
                verified = await self.turnstile.verify(form.turnstile_token, remote_ip)
            except TurnstileUnavailable:
                logger.exception("turnstile_unavailable")
                sentry_sdk.capture_exception()
                raise
            if not verified:
                raise VerificationFailed

        submission = await self.repository.create(
            location_id=form.location_id,
            name=form.name,
            email=form.email,
            phone=form.phone,
            message=form.message,
        )
        logger.info(
            "contact_submission_saved", submission_id=submission.id, location_id=form.location_id
        )

        recipient = await self.recipients.resolve(form.location_id)
        try:
            await self.email_sender.send(self.build_notification(form, recipient))
        except EmailSendError:
            logger.exception("contact_notification_failed", submission_id=submission.id)
            sentry_sdk.capture_exception()
