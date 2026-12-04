from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from structlog.testing import capture_logs

from app.core.email.message import EmailMessage
from app.modules.forms.models import ContactSubmission
from app.modules.forms.recipients import RecipientResolver
from app.modules.forms.repository import ContactSubmissionRepository
from app.modules.forms.schemas import ContactForm
from app.modules.forms.service import NOTIFICATION_SUBJECT, ContactService
from tests.support import (
    BRANCH_LOCATION_ID,
    CMS_BRANCH_EMAIL,
    CMS_EMAILS,
    CMS_HQ_EMAIL,
    CONTACT_EMAIL_TO,
    DIRECTUS_READ_TOKEN,
    DIRECTUS_URL,
    HQ_LOCATION_ID,
    DirectusStub,
    RecordingEmailSender,
)

FORM = ContactForm(
    location_id=HQ_LOCATION_ID,
    name="Jan Novák",
    email="jan@example.cz",
    message="Dobrý den, mám dotaz.",
)


def make_service(
    session: AsyncSession,
    email_sender: RecordingEmailSender,
    directus: DirectusStub | None = None,
) -> ContactService:
    return ContactService(
        repository=ContactSubmissionRepository(session),
        email_sender=email_sender,
        recipients=RecipientResolver(
            client=(directus or DirectusStub()).client(),
            directus_url=DIRECTUS_URL,
            read_token=DIRECTUS_READ_TOKEN,
            fallback=CONTACT_EMAIL_TO,
        ),
    )


async def count_submissions(session: AsyncSession) -> int:
    return await session.scalar(select(func.count()).select_from(ContactSubmission)) or 0


async def test_submit_saves_submission_and_sends_notification(
    session: AsyncSession, email_sender: RecordingEmailSender
) -> None:
    await make_service(session, email_sender).submit(FORM)

    submission = await session.scalar(select(ContactSubmission))
    assert submission is not None
    assert (
        submission.location_id,
        submission.name,
        submission.email,
        submission.phone,
        submission.message,
    ) == (HQ_LOCATION_ID, "Jan Novák", "jan@example.cz", "", "Dobrý den, mám dotaz.")
    assert email_sender.sent == [
        EmailMessage(
            to=CMS_HQ_EMAIL,
            subject=NOTIFICATION_SUBJECT,
            text="Jméno: Jan Novák\nE-mail: jan@example.cz\n\nDobrý den, mám dotaz.\n",
            reply_to="jan@example.cz",
        )
    ]


async def test_form_with_phone_goes_to_selected_location(
    session: AsyncSession, email_sender: RecordingEmailSender
) -> None:
    form = FORM.model_copy(update={"location_id": BRANCH_LOCATION_ID, "phone": "+420 777 123 456"})

    await make_service(session, email_sender).submit(form)

    submission = await session.scalar(select(ContactSubmission))
    assert submission is not None
    assert (submission.location_id, submission.phone) == (BRANCH_LOCATION_ID, "+420 777 123 456")
    assert email_sender.sent == [
        EmailMessage(
            to=CMS_BRANCH_EMAIL,
            subject=NOTIFICATION_SUBJECT,
            text=(
                "Jméno: Jan Novák\nE-mail: jan@example.cz\nTelefon: +420 777 123 456\n\n"
                "Dobrý den, mám dotaz.\n"
            ),
            reply_to="jan@example.cz",
        )
    ]


async def test_form_without_location_uses_env_recipient(
    session: AsyncSession, email_sender: RecordingEmailSender
) -> None:
    directus = DirectusStub()

    await make_service(session, email_sender, directus).submit(
        FORM.model_copy(update={"location_id": None})
    )

    submission = await session.scalar(select(ContactSubmission))
    assert submission is not None
    assert submission.location_id is None
    assert [message.to for message in email_sender.sent] == [CONTACT_EMAIL_TO]
    assert directus.requests == []


async def test_missing_cms_email_uses_env_recipient(
    session: AsyncSession, email_sender: RecordingEmailSender
) -> None:
    directus = DirectusStub(emails={HQ_LOCATION_ID: None})

    await make_service(session, email_sender, directus).submit(FORM)

    assert [message.to for message in email_sender.sent] == [CONTACT_EMAIL_TO]


async def test_honeypot_saves_nothing_and_sends_nothing(
    session: AsyncSession, email_sender: RecordingEmailSender
) -> None:
    spam = FORM.model_copy(update={"website": "https://spam.example"})
    directus = DirectusStub()

    with capture_logs() as logs:
        await make_service(session, email_sender, directus).submit(spam)

    assert await count_submissions(session) == 0
    assert email_sender.sent == []
    assert directus.requests == []
    assert [log["event"] for log in logs] == ["contact_form_honeypot_triggered"]


async def test_email_failure_keeps_submission_and_logs_without_personal_data(
    session: AsyncSession,
) -> None:
    failing_sender = RecordingEmailSender(fail=True)
    form = FORM.model_copy(update={"phone": "+420 777 123 456"})

    with capture_logs() as logs:
        # Selhání e-mailu se nepropaguje – odesílatel dostane úspěšnou odpověď
        await make_service(session, failing_sender).submit(form)

    assert await count_submissions(session) == 1
    submission_id = await session.scalar(select(ContactSubmission.id))
    failure = next(log for log in logs if log["event"] == "contact_notification_failed")
    assert failure["log_level"] == "error"
    assert failure["submission_id"] == submission_id
    assert failure["exc_info"] is True
    logged = repr(logs)
    for personal in (form.name, form.email, form.phone, form.message, *CMS_EMAILS.values()):
        assert str(personal) not in logged


async def test_recipient_fallback_log_has_no_personal_data(session: AsyncSession) -> None:
    form = FORM.model_copy(update={"phone": "+420 777 123 456"})

    with capture_logs() as logs:
        await make_service(session, RecordingEmailSender(), DirectusStub(emails={})).submit(form)

    fallback = next(log for log in logs if log["event"] == "contact_recipient_fallback")
    assert fallback["location_id"] == HQ_LOCATION_ID
    logged = repr(logs)
    for personal in (form.name, form.email, form.phone, form.message, CONTACT_EMAIL_TO):
        assert personal not in logged
