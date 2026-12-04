"""Pomocné třídy a funkce testů (fixtures jsou v conftest.py)."""

import socket
from dataclasses import dataclass, field
from urllib.parse import parse_qs

import httpx
from aiosmtpd.smtp import SMTP, Envelope, Session
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncEngine

from app.core.config import Settings
from app.core.db import create_sessionmaker
from app.core.email.message import EmailMessage, EmailSendError
from app.core.resources import AppResources
from app.main import create_app
from app.modules.forms.turnstile import SITEVERIFY_URL

RATE_LIMIT_SECRET = "test-rate-limit-secret-0123456789abcdef"
# Záložní příjemce z prostředí (CONTACT_EMAIL_TO)
CONTACT_EMAIL_TO = "info@example.cz"
# Příjemci nastavení v Directusu (kolekce locations, klíč = ID místa) – mají přednost před zálohou
DIRECTUS_URL = "http://directus.test:8055"
# Token uživatele „Web – čtení“ – DirectusStub bez něj odpovídá 403 jako veřejná role
DIRECTUS_READ_TOKEN = "test-directus-read-token-0123456789abcdef"
HQ_LOCATION_ID = 1
BRANCH_LOCATION_ID = 2
CMS_HQ_EMAIL = "sidlo@example.cz"
CMS_BRANCH_EMAIL = "pobocka@example.cz"
CMS_EMAILS: dict[int, str | None] = {
    HQ_LOCATION_ID: CMS_HQ_EMAIL,
    BRANCH_LOCATION_ID: CMS_BRANCH_EMAIL,
}
# Adresa z dokumentačního rozsahu (RFC 5737)
CLIENT_IP = "203.0.113.7"


@dataclass
class RecordingEmailSender:
    """Testovací e-mailový backend: zaznamená zprávy, případně simuluje výpadek."""

    fail: bool = False
    sent: list[EmailMessage] = field(default_factory=list)

    async def send(self, message: EmailMessage) -> None:
        if self.fail:
            raise EmailSendError("SMTP: odeslání selhalo (test)")
        self.sent.append(message)


@dataclass
class DirectusStub:
    """Testovací Directus (MockTransport): `/items/locations/<id>` vrací e-mail místa.

    Bez tokenu `DIRECTUS_READ_TOKEN` a u neznámého ID odpovídá 403 jako Directus.
    """

    emails: dict[int, str | None] = field(default_factory=lambda: dict(CMS_EMAILS))
    requests: list[httpx.Request] = field(default_factory=list)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.headers.get("authorization") != f"Bearer {DIRECTUS_READ_TOKEN}":
            return httpx.Response(403, json={"errors": [{"message": "Forbidden"}]})
        prefix, _, location_id = request.url.path.rpartition("/")
        if prefix != "/items/locations" or not location_id.isdigit():
            return httpx.Response(404, json={"errors": [{"message": "Route doesn't exist."}]})
        if int(location_id) not in self.emails:
            return httpx.Response(403, json={"errors": [{"message": "Forbidden"}]})
        return httpx.Response(200, json={"data": {"email": self.emails[int(location_id)]}})

    def client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(transport=httpx.MockTransport(self))


# Testovací klíč a tokeny Turnstile (skutečný Cloudflare se v testech nevolá)
TURNSTILE_SECRET = "test-turnstile-secret"
TURNSTILE_VALID_TOKEN = "valid-token"


@dataclass
class TurnstileStub:
    """Testovací Cloudflare siteverify (MockTransport): platný je jen `TURNSTILE_VALID_TOKEN`.

    `response` přepíše odpověď (výpadek, chybná konfigurace), `error` simuluje síťovou chybu.
    """

    response: httpx.Response | None = None
    error: httpx.HTTPError | None = None
    requests: list[httpx.Request] = field(default_factory=list)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.error is not None:
            raise self.error
        if self.response is not None:
            return self.response
        form = parse_qs(request.content.decode())
        valid = form.get("secret") == [TURNSTILE_SECRET] and form.get("response") == [
            TURNSTILE_VALID_TOKEN
        ]
        if valid:
            return httpx.Response(200, json={"success": True, "error-codes": []})
        return httpx.Response(
            200, json={"success": False, "error-codes": ["invalid-input-response"]}
        )

    @property
    def forms(self) -> list[dict[str, list[str]]]:
        """Těla odeslaných požadavků (secret, response, remoteip)."""
        return [parse_qs(request.content.decode()) for request in self.requests]


def http_client(directus: DirectusStub, turnstile: TurnstileStub) -> httpx.AsyncClient:
    """Sdílený HTTP klient aplikace: Cloudflare siteverify → `turnstile`, ostatní → `directus`."""

    def route(request: httpx.Request) -> httpx.Response:
        if str(request.url) == SITEVERIFY_URL:
            return turnstile(request)
        return directus(request)

    return httpx.AsyncClient(transport=httpx.MockTransport(route))


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "environment": "local",
        "database_url": "postgresql+psycopg://app:app@localhost:5432/app",
        "redis_url": "redis://localhost:6379/0",
        "rate_limit_secret": RATE_LIMIT_SECRET,
        "email_backend": "smtp",
        "smtp_host": "localhost",
        "mail_from": "web@example.cz",
        "mail_from_name": "Web",
        "directus_internal_url": DIRECTUS_URL,
        "directus_read_token": DIRECTUS_READ_TOKEN,
        "contact_email_to": CONTACT_EMAIL_TO,
    }
    values.update(overrides)
    # model_validate nečte prostředí – testy nezávisí na proměnných shellu
    return Settings.model_validate(values)


def make_app(
    engine: AsyncEngine,
    redis: Redis,
    email_sender: RecordingEmailSender,
    directus: DirectusStub | None = None,
    turnstile: TurnstileStub | None = None,
    **settings: object,
) -> FastAPI:
    app = create_app()
    app.state.resources = AppResources(
        settings=make_settings(**settings),
        engine=engine,
        sessionmaker=create_sessionmaker(engine),
        redis=redis,
        http_client=http_client(directus or DirectusStub(), turnstile or TurnstileStub()),
        email_sender=email_sender,
    )
    return app


def make_client(app: FastAPI, client_ip: str = CLIENT_IP) -> AsyncClient:
    transport = ASGITransport(app=app, client=(client_ip, 50000))
    return AsyncClient(transport=transport, base_url="http://test")


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port: int = sock.getsockname()[1]
        return port


class SmtpInbox:
    """Handler aiosmtpd – ukládá přijaté zprávy (skutečný SMTP server v testovacím vlákně)."""

    def __init__(self) -> None:
        self.envelopes: list[Envelope] = []

    async def handle_DATA(self, server: SMTP, session: Session, envelope: Envelope) -> str:
        self.envelopes.append(envelope)
        return "250 OK"


@dataclass(frozen=True)
class SmtpServer:
    host: str
    port: int
    inbox: SmtpInbox
