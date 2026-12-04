from collections.abc import Callable

import httpx
import pytest
from structlog.testing import capture_logs

from app.modules.forms.recipients import DIRECTUS_TIMEOUT_SECONDS, RecipientResolver
from tests.support import (
    BRANCH_LOCATION_ID,
    CMS_EMAILS,
    CONTACT_EMAIL_TO,
    DIRECTUS_READ_TOKEN,
    DIRECTUS_URL,
    HQ_LOCATION_ID,
    DirectusStub,
)


def make_resolver(
    handler: Callable[[httpx.Request], httpx.Response], directus_url: str = DIRECTUS_URL
) -> RecipientResolver:
    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    return RecipientResolver(client, directus_url, DIRECTUS_READ_TOKEN, CONTACT_EMAIL_TO)


@pytest.mark.parametrize("location_id", [HQ_LOCATION_ID, BRANCH_LOCATION_ID])
async def test_recipient_comes_from_directus_location(location_id: int) -> None:
    directus = DirectusStub()

    with capture_logs() as logs:
        recipient = await make_resolver(directus).resolve(location_id)

    assert recipient == CMS_EMAILS[location_id]
    assert logs == []
    [request] = directus.requests
    assert request.method == "GET"
    assert request.url.copy_with(query=None) == f"{DIRECTUS_URL}/items/locations/{location_id}"
    assert dict(request.url.params) == {"fields": "email"}
    assert request.headers["authorization"] == f"Bearer {DIRECTUS_READ_TOKEN}"
    assert request.extensions["timeout"]["read"] == DIRECTUS_TIMEOUT_SECONDS


async def test_form_without_location_uses_env_recipient_without_request() -> None:
    directus = DirectusStub()

    with capture_logs() as logs:
        recipient = await make_resolver(directus).resolve(None)

    assert recipient == CONTACT_EMAIL_TO
    assert directus.requests == []
    assert logs == []


async def test_trailing_slash_in_directus_url() -> None:
    # AnyHttpUrl v nastavení přidává koncové lomítko
    directus = DirectusStub()

    recipient = await make_resolver(directus, f"{DIRECTUS_URL}/").resolve(BRANCH_LOCATION_ID)

    assert recipient == CMS_EMAILS[BRANCH_LOCATION_ID]
    assert directus.requests[0].url.path == f"/items/locations/{BRANCH_LOCATION_ID}"


def respond(status: int, content: bytes) -> Callable[[httpx.Request], httpx.Response]:
    return lambda request: httpx.Response(status, content=content)


def raise_error(error: type[httpx.TransportError]) -> Callable[[httpx.Request], httpx.Response]:
    def handler(request: httpx.Request) -> httpx.Response:
        raise error("selhání", request=request)

    return handler


@pytest.mark.parametrize(
    ("handler", "reason"),
    [
        (respond(200, b'{"data": {"email": null}}'), "missing_email"),
        (respond(200, b'{"data": {}}'), "missing_email"),
        (respond(200, b'{"data": {"email": "neni-email"}}'), "invalid_response"),
        (respond(200, b'{"data": {"email": ""}}'), "invalid_response"),
        (respond(200, b'{"data": null}'), "invalid_response"),
        (respond(200, b'{"data": [{"email": "sidlo@example.cz"}]}'), "invalid_response"),
        (respond(200, b'{"errors": []}'), "invalid_response"),
        (respond(200, b"<html>"), "invalid_response"),
        # Neznámé nebo nepublikované místo – veřejný přístup Directusu vrací 403
        (DirectusStub(emails={}), "HTTP 403"),
        (respond(404, b'{"errors": [{"message": "Not found"}]}'), "HTTP 404"),
        (respond(503, b""), "HTTP 503"),
        (raise_error(httpx.ConnectError), "ConnectError"),
        (raise_error(httpx.ReadTimeout), "ReadTimeout"),
    ],
)
async def test_falls_back_to_env_recipient(
    handler: Callable[[httpx.Request], httpx.Response], reason: str
) -> None:
    with capture_logs() as logs:
        recipient = await make_resolver(handler).resolve(HQ_LOCATION_ID)

    assert recipient == CONTACT_EMAIL_TO
    # Jen ID místa a důvod – žádná adresa ani obsah odpovědi
    assert logs == [
        {
            "event": "contact_recipient_fallback",
            "log_level": "warning",
            "location_id": HQ_LOCATION_ID,
            "reason": reason,
        }
    ]
