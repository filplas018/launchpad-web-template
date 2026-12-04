import json
from collections.abc import Callable

import httpx
import pytest

from app.core.email.brevo import BREVO_SEND_URL, BrevoEmailSender
from app.core.email.factory import build_email_sender
from app.core.email.message import EmailMessage, EmailSendError
from app.core.email.smtp import SmtpEmailSender
from tests.support import make_settings

MESSAGE = EmailMessage(
    to="info@example.cz",
    subject="Nová zpráva z kontaktního formuláře",
    text="Jméno: Jan Novák\n\nDobrý den\n",
    reply_to="jan@example.cz",
)


class BrevoStub:
    def __init__(self, respond: Callable[[httpx.Request], httpx.Response]) -> None:
        self.respond = respond
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.respond(request)


def make_sender(stub: BrevoStub, api_key: str = "brevo-key") -> BrevoEmailSender:
    client = httpx.AsyncClient(transport=httpx.MockTransport(stub))
    return BrevoEmailSender(client, api_key, from_email="web@example.cz", from_name="Web")


def created(request: httpx.Request) -> httpx.Response:
    return httpx.Response(201, json={"messageId": "<1@smtp-relay.mailin.fr>"})


async def test_posts_transactional_email() -> None:
    stub = BrevoStub(created)

    await make_sender(stub).send(MESSAGE)

    [request] = stub.requests
    assert request.method == "POST"
    assert str(request.url) == BREVO_SEND_URL
    assert request.headers["api-key"] == "brevo-key"
    assert json.loads(request.content) == {
        "sender": {"name": "Web", "email": "web@example.cz"},
        "to": [{"email": "info@example.cz"}],
        "replyTo": {"email": "jan@example.cz"},
        "subject": MESSAGE.subject,
        "textContent": MESSAGE.text,
    }


async def test_payload_without_reply_to() -> None:
    stub = BrevoStub(created)

    await make_sender(stub).send(EmailMessage(to="info@example.cz", subject="S", text="T"))

    assert "replyTo" not in json.loads(stub.requests[0].content)


async def test_error_response_raises_without_response_body() -> None:
    stub = BrevoStub(
        lambda request: httpx.Response(400, json={"message": "invalid jan@example.cz"})
    )

    with pytest.raises(EmailSendError) as exc_info:
        await make_sender(stub).send(MESSAGE)

    assert str(exc_info.value) == "Brevo: odpověď HTTP 400"


async def test_network_error_raises_email_send_error() -> None:
    def fail(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused", request=request)

    with pytest.raises(EmailSendError) as exc_info:
        await make_sender(BrevoStub(fail)).send(MESSAGE)

    assert str(exc_info.value) == "Brevo: spojení selhalo (ConnectError)"


async def test_factory_configures_brevo_from_settings() -> None:
    stub = BrevoStub(created)
    settings = make_settings(
        email_backend="brevo",
        brevo_api_key="prod-key",
        mail_from="noreply@example.cz",
        mail_from_name="Example",
    )

    async with httpx.AsyncClient(transport=httpx.MockTransport(stub)) as client:
        await build_email_sender(settings, client).send(MESSAGE)

    [request] = stub.requests
    assert request.headers["api-key"] == "prod-key"
    assert json.loads(request.content)["sender"] == {
        "name": "Example",
        "email": "noreply@example.cz",
    }


async def test_factory_configures_smtp_from_settings() -> None:
    settings = make_settings(email_backend="smtp", smtp_host="mailpit", smtp_port=2525)

    async with httpx.AsyncClient() as client:
        sender = build_email_sender(settings, client)

    assert isinstance(sender, SmtpEmailSender)
    assert (sender.host, sender.port, sender.from_email) == ("mailpit", 2525, "web@example.cz")
