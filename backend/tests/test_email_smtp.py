from email import message_from_bytes
from email.message import Message

import pytest

from app.core.email.message import EmailMessage, EmailSendError
from app.core.email.smtp import SmtpEmailSender
from tests.support import SmtpServer, free_port

MESSAGE = EmailMessage(
    to="info@example.cz",
    subject="Nová zpráva z kontaktního formuláře",
    text="Jméno: Jan Novák\n\nDobrý den\n",
    reply_to="jan@example.cz",
)


def make_sender(port: int) -> SmtpEmailSender:
    return SmtpEmailSender(
        host="127.0.0.1", port=port, from_email="web@example.cz", from_name="Web Example"
    )


def received(smtp_server: SmtpServer) -> Message:
    [envelope] = smtp_server.inbox.envelopes
    assert envelope.mail_from == "web@example.cz"
    assert envelope.rcpt_tos == ["info@example.cz"]
    assert isinstance(envelope.original_content, bytes)
    return message_from_bytes(envelope.original_content)


async def test_sends_message_over_smtp(smtp_server: SmtpServer) -> None:
    await make_sender(smtp_server.port).send(MESSAGE)

    mime = received(smtp_server)
    assert mime["From"] == "Web Example <web@example.cz>"
    assert mime["To"] == "info@example.cz"
    assert mime["Reply-To"] == "jan@example.cz"
    assert mime["Message-ID"].endswith("@example.cz>")
    assert mime["Date"]
    payload = mime.get_payload(decode=True)
    assert isinstance(payload, bytes)
    # SMTP přenáší řádky jako CRLF
    assert payload.decode().replace("\r\n", "\n") == MESSAGE.text


async def test_message_without_reply_to(smtp_server: SmtpServer) -> None:
    await make_sender(smtp_server.port).send(
        EmailMessage(to="info@example.cz", subject="Test", text="Text")
    )

    assert received(smtp_server)["Reply-To"] is None


async def test_unreachable_server_raises_email_send_error() -> None:
    with pytest.raises(EmailSendError) as exc_info:
        await make_sender(free_port()).send(MESSAGE)

    # Zpráva výjimky jde do logu a Sentry – nesmí obsahovat adresy z e-mailu
    assert "jan@example.cz" not in str(exc_info.value)
    assert str(exc_info.value).startswith("SMTP: odeslání selhalo")
