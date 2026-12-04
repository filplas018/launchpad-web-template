"""Celá aplikace včetně lifespan: konfigurace z prostředí, skutečný Postgres, Redis a SMTP."""

import json
from collections.abc import AsyncIterator, Iterator
from typing import Any

import pytest
import sentry_sdk
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient
from redis.asyncio import Redis
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport

from app.core.config import get_settings
from app.main import create_app
from tests.support import CLIENT_IP, RATE_LIMIT_SECRET, SmtpServer, free_port

PERSONAL = {
    "name": "Jan Novák",
    "email": "jan.novak@example.cz",
    "phone": "777 123 456",
    "message": "Tajný dotaz",
}
FORM = {"location_id": 1, **PERSONAL}


@pytest.fixture
def app_env(
    monkeypatch: pytest.MonkeyPatch,
    restore_logging: None,
    _database_schema: None,
    database_url: str,
    redis_url: str,
) -> Iterator[pytest.MonkeyPatch]:
    """Proměnné prostředí jako v docker-compose; jednotlivé testy je mohou přepsat."""
    env = {
        "ENVIRONMENT": "production",
        "DATABASE_URL": database_url,
        "REDIS_URL": redis_url,
        "RATE_LIMIT_SECRET": RATE_LIMIT_SECRET,
        "SENTRY_DSN": "",
        "EMAIL_BACKEND": "smtp",
        "SMTP_HOST": "127.0.0.1",
        "SMTP_PORT": str(free_port()),
        "MAIL_FROM": "web@example.cz",
        # Nedostupný Directus → příjemce ze zálohy v prostředí
        "DIRECTUS_INTERNAL_URL": f"http://127.0.0.1:{free_port()}",
        "DIRECTUS_READ_TOKEN": "test-directus-read-token-0123456789abcdef",
        "CONTACT_EMAIL_TO": "info@example.cz",
    }
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    get_settings.cache_clear()
    yield monkeypatch
    get_settings.cache_clear()


async def running_app_client() -> AsyncIterator[AsyncClient]:
    app = create_app()
    async with LifespanManager(app) as manager:
        transport = ASGITransport(
            app=manager.app, client=(CLIENT_IP, 50000), raise_app_exceptions=False
        )
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            yield client


async def test_lifespan_wires_real_services(
    app_env: pytest.MonkeyPatch, smtp_server: SmtpServer, redis: Redis
) -> None:
    app_env.setenv("SMTP_PORT", str(smtp_server.port))

    async for client in running_app_client():
        health = await client.get("/api/health")
        contact = await client.post("/api/forms/contact", json=FORM)

    assert (health.status_code, health.json()) == (200, {"status": "ok"})
    assert (contact.status_code, contact.json()) == (200, {"status": "ok"})
    [envelope] = smtp_server.inbox.envelopes
    assert envelope.rcpt_tos == ["info@example.cz"]


@pytest.mark.parametrize(
    ("environment", "status"), [("production", 404), ("staging", 200), ("local", 200)]
)
async def test_api_docs_only_outside_production(
    app_env: pytest.MonkeyPatch, environment: str, status: int
) -> None:
    app_env.setenv("ENVIRONMENT", environment)

    async for client in running_app_client():
        docs = await client.get("/api/docs")
        schema = await client.get("/api/openapi.json")

    assert (docs.status_code, schema.status_code) == (status, status)


class CapturingTransport(Transport):
    def __init__(self) -> None:
        super().__init__()
        self.envelopes: list[Envelope] = []

    def capture_envelope(self, envelope: Envelope) -> None:
        self.envelopes.append(envelope)

    def events(self) -> list[dict[str, Any]]:
        return [dict(event) for e in self.envelopes if (event := e.get_event()) is not None]


@pytest.fixture
def sentry_events(app_env: pytest.MonkeyPatch) -> Iterator[CapturingTransport]:
    app_env.setenv("SENTRY_DSN", "https://public@sentry.example.invalid/1")
    transport = CapturingTransport()
    yield transport
    sentry_sdk.get_client().close()
    sentry_sdk.get_global_scope().set_client(None)


def use_transport(transport: CapturingTransport) -> None:
    # Sentry inicializuje až lifespan – skutečný HTTP transport se nahradí zachytávacím
    client = sentry_sdk.get_client()
    assert client.is_active()
    assert client.transport is not None
    client.transport.kill()
    client.transport = transport


def assert_no_personal_data(event: dict[str, Any]) -> None:
    serialized = json.dumps(event, ensure_ascii=False, default=str)
    for personal in (*PERSONAL.values(), CLIENT_IP):
        assert personal not in serialized


async def test_email_failure_is_reported_to_sentry_without_personal_data(
    sentry_events: CapturingTransport, redis: Redis
) -> None:
    # SMTP_PORT z app_env míří na zavřený port → odeslání selže
    async for client in running_app_client():
        use_transport(sentry_events)
        response = await client.post(
            "/api/forms/contact", json=FORM, headers={"X-Forwarded-For": CLIENT_IP}
        )

    assert response.json() == {"status": "ok"}
    [event] = sentry_events.events()
    exception_types = [value["type"] for value in event["exception"]["values"]]
    assert "EmailSendError" in exception_types
    assert event["environment"] == "production"
    assert_no_personal_data(event)


async def test_unhandled_error_is_reported_without_request_body(
    sentry_events: CapturingTransport, app_env: pytest.MonkeyPatch
) -> None:
    # Nedostupný Redis → rate limit selže → 500 (fail-closed)
    app_env.setenv("REDIS_URL", f"redis://127.0.0.1:{free_port()}/0")

    async for client in running_app_client():
        use_transport(sentry_events)
        response = await client.post(
            "/api/forms/contact", json=FORM, headers={"X-Forwarded-For": CLIENT_IP}
        )

    assert response.status_code == 500
    [event] = sentry_events.events()
    assert event["request"]["url"].endswith("/api/forms/contact")
    assert "data" not in event["request"]
    assert_no_personal_data(event)
