import httpx
import pytest
import sentry_sdk
from httpx import AsyncClient
from redis.asyncio import Redis
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncEngine
from structlog.testing import capture_logs

from app.modules.forms.models import ContactSubmission
from app.modules.forms.router import VERIFICATION_FAILED_DETAIL, VERIFICATION_UNAVAILABLE_DETAIL
from tests.support import (
    BRANCH_LOCATION_ID,
    CLIENT_IP,
    CMS_EMAILS,
    CONTACT_EMAIL_TO,
    HQ_LOCATION_ID,
    TURNSTILE_SECRET,
    TURNSTILE_VALID_TOKEN,
    DirectusStub,
    RecordingEmailSender,
    TurnstileStub,
    make_app,
    make_client,
)

PERSONAL = {
    "name": "Jan Novák",
    "email": "jan@example.cz",
    "phone": "777 123 456",
    "message": "Dobrý den",
}
FORM = {"location_id": HQ_LOCATION_ID, **PERSONAL}


async def count_submissions(engine: AsyncEngine) -> int:
    async with engine.connect() as connection:
        query = select(func.count()).select_from(ContactSubmission)
        return (await connection.execute(query)).scalar_one()


@pytest.mark.parametrize("location_id", [HQ_LOCATION_ID, BRANCH_LOCATION_ID])
async def test_submit_contact(
    client: AsyncClient,
    engine: AsyncEngine,
    email_sender: RecordingEmailSender,
    location_id: int,
) -> None:
    response = await client.post("/api/forms/contact", json={**FORM, "location_id": location_id})

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    async with engine.connect() as connection:
        row = (
            await connection.execute(select(ContactSubmission.location_id, ContactSubmission.phone))
        ).one()
    assert tuple(row) == (location_id, "777 123 456")
    assert [message.to for message in email_sender.sent] == [CMS_EMAILS[location_id]]


async def test_form_without_location_goes_to_env_recipient(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> None:
    directus = DirectusStub()
    form = {key: value for key, value in FORM.items() if key != "location_id"}
    app = make_app(engine, redis, email_sender, directus)
    async with make_client(app) as client:
        response = await client.post("/api/forms/contact", json=form)

    assert response.status_code == 200
    assert [message.to for message in email_sender.sent] == [CONTACT_EMAIL_TO]
    assert directus.requests == []


async def test_phone_is_optional(client: AsyncClient, email_sender: RecordingEmailSender) -> None:
    form = {key: value for key, value in FORM.items() if key != "phone"}

    response = await client.post("/api/forms/contact", json=form)

    assert response.status_code == 200
    [message] = email_sender.sent
    assert "Telefon" not in message.text


async def test_submitter_cannot_choose_recipient(
    client: AsyncClient, email_sender: RecordingEmailSender
) -> None:
    response = await client.post(
        "/api/forms/contact", json={**FORM, "to": "cizi@example.cz", "recipient": "cizi@example.cz"}
    )

    assert response.status_code == 200
    assert [message.to for message in email_sender.sent] == [CMS_EMAILS[HQ_LOCATION_ID]]


async def test_missing_cms_email_falls_back_to_env_recipient(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> None:
    app = make_app(engine, redis, email_sender, DirectusStub(emails={BRANCH_LOCATION_ID: None}))
    async with make_client(app) as client:
        response = await client.post(
            "/api/forms/contact", json={**FORM, "location_id": BRANCH_LOCATION_ID}
        )

    assert response.status_code == 200
    assert [message.to for message in email_sender.sent] == [CONTACT_EMAIL_TO]


async def test_unknown_location_falls_back_to_env_recipient(
    client: AsyncClient, engine: AsyncEngine, email_sender: RecordingEmailSender
) -> None:
    # Neexistující / nepublikované místo: Directus vrátí 403, zpráva se přesto uloží a doručí
    response = await client.post("/api/forms/contact", json={**FORM, "location_id": 999})

    assert response.status_code == 200
    assert await count_submissions(engine) == 1
    assert [message.to for message in email_sender.sent] == [CONTACT_EMAIL_TO]


async def test_honeypot_gets_identical_response(
    client: AsyncClient, engine: AsyncEngine, email_sender: RecordingEmailSender
) -> None:
    honest = await client.post("/api/forms/contact", json=FORM)
    spam = await client.post("/api/forms/contact", json={**FORM, "website": "https://spam.example"})

    assert (spam.status_code, spam.json()) == (honest.status_code, honest.json())
    assert await count_submissions(engine) == 1
    assert len(email_sender.sent) == 1


async def test_email_failure_still_returns_ok(engine: AsyncEngine, redis: Redis) -> None:
    app = make_app(engine, redis, RecordingEmailSender(fail=True))
    async with make_client(app) as client:
        response = await client.post("/api/forms/contact", json=FORM)

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert await count_submissions(engine) == 1


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("email", "neni-email"),
        ("phone", "1" * 41),
        ("location_id", 0),
        ("location_id", -1),
        ("location_id", "abc"),
        # Mimo rozsah sloupce integer – 422, ne 500 z databáze
        ("location_id", 2_147_483_648),
        ("turnstile_token", "x" * 2049),
    ],
)
async def test_invalid_payload_returns_422(
    client: AsyncClient, engine: AsyncEngine, field: str, value: object
) -> None:
    response = await client.post("/api/forms/contact", json={**FORM, field: value})

    assert response.status_code == 422
    assert [error["loc"] for error in response.json()["detail"]] == [["body", field]]
    assert await count_submissions(engine) == 0


async def test_request_log_has_no_client_ip_or_form_data(client: AsyncClient) -> None:
    with capture_logs() as logs:
        await client.post("/api/forms/contact?utm=x", json=FORM)

    request_log = next(log for log in logs if log["event"] == "request")
    assert request_log["method"] == "POST"
    assert request_log["path"] == "/api/forms/contact"
    assert request_log["status"] == 200
    assert request_log["duration_ms"] >= 0
    logged = repr(logs)
    for private in ("203.0.113.7", "utm", *PERSONAL.values()):
        assert private not in logged


async def test_without_turnstile_secret_cloudflare_is_not_asked(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> None:
    turnstile = TurnstileStub()
    app = make_app(engine, redis, email_sender, turnstile=turnstile)
    async with make_client(app) as client:
        response = await client.post("/api/forms/contact", json=FORM)

    assert response.status_code == 200
    assert turnstile.requests == []


async def test_turnstile_valid_token_saves_and_sends(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> None:
    turnstile = TurnstileStub()
    app = make_app(
        engine, redis, email_sender, turnstile=turnstile, turnstile_secret_key=TURNSTILE_SECRET
    )
    async with make_client(app) as client:
        response = await client.post(
            "/api/forms/contact", json={**FORM, "turnstile_token": TURNSTILE_VALID_TOKEN}
        )

    assert response.status_code == 200
    assert await count_submissions(engine) == 1
    assert len(email_sender.sent) == 1
    # IP klienta jde Cloudflare jako remoteip
    assert turnstile.forms[0]["remoteip"] == [CLIENT_IP]


@pytest.mark.parametrize("token", ["", "bot-token"])
async def test_turnstile_missing_or_rejected_token_returns_403(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender, token: str
) -> None:
    app = make_app(engine, redis, email_sender, turnstile_secret_key=TURNSTILE_SECRET)
    async with make_client(app) as client:
        response = await client.post("/api/forms/contact", json={**FORM, "turnstile_token": token})

    assert response.status_code == 403
    assert response.json() == {"detail": VERIFICATION_FAILED_DETAIL}
    assert await count_submissions(engine) == 0
    assert email_sender.sent == []


async def test_turnstile_outage_returns_503_and_reports_to_sentry(
    engine: AsyncEngine,
    redis: Redis,
    email_sender: RecordingEmailSender,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: list[object] = []
    monkeypatch.setattr(sentry_sdk, "capture_exception", lambda *args: captured.append(args))
    turnstile = TurnstileStub(error=httpx.ConnectTimeout("timeout"))
    app = make_app(
        engine, redis, email_sender, turnstile=turnstile, turnstile_secret_key=TURNSTILE_SECRET
    )
    async with make_client(app) as client:
        response = await client.post(
            "/api/forms/contact", json={**FORM, "turnstile_token": TURNSTILE_VALID_TOKEN}
        )

    assert response.status_code == 503
    assert response.json() == {"detail": VERIFICATION_UNAVAILABLE_DETAIL}
    assert await count_submissions(engine) == 0
    assert len(captured) == 1


async def test_honeypot_skips_turnstile(
    engine: AsyncEngine, redis: Redis, email_sender: RecordingEmailSender
) -> None:
    turnstile = TurnstileStub()
    app = make_app(
        engine, redis, email_sender, turnstile=turnstile, turnstile_secret_key=TURNSTILE_SECRET
    )
    async with make_client(app) as client:
        response = await client.post(
            "/api/forms/contact", json={**FORM, "website": "https://spam.example"}
        )

    assert response.status_code == 200
    assert turnstile.requests == []
    assert await count_submissions(engine) == 0
