import httpx
import pytest
from structlog.testing import capture_logs

from app.modules.forms.turnstile import SITEVERIFY_URL, TurnstileUnavailable, TurnstileVerifier
from tests.support import (
    CLIENT_IP,
    TURNSTILE_SECRET,
    TURNSTILE_VALID_TOKEN,
    DirectusStub,
    TurnstileStub,
    http_client,
)


def make_verifier(turnstile: TurnstileStub) -> TurnstileVerifier:
    return TurnstileVerifier(http_client(DirectusStub(), turnstile), TURNSTILE_SECRET)


async def test_valid_token_passes_with_secret_and_client_ip() -> None:
    turnstile = TurnstileStub()

    assert await make_verifier(turnstile).verify(TURNSTILE_VALID_TOKEN, CLIENT_IP) is True

    [request] = turnstile.requests
    assert str(request.url) == SITEVERIFY_URL
    assert turnstile.forms == [
        {"secret": [TURNSTILE_SECRET], "response": [TURNSTILE_VALID_TOKEN], "remoteip": [CLIENT_IP]}
    ]


async def test_client_ip_is_optional() -> None:
    turnstile = TurnstileStub()

    assert await make_verifier(turnstile).verify(TURNSTILE_VALID_TOKEN, None) is True
    assert "remoteip" not in turnstile.forms[0]


async def test_rejected_token_fails_and_logs_error_codes_without_token() -> None:
    with capture_logs() as logs:
        verified = await make_verifier(TurnstileStub()).verify("bot-token", CLIENT_IP)

    assert verified is False
    assert logs == [
        {
            "event": "turnstile_rejected",
            "error_codes": ["invalid-input-response"],
            "log_level": "info",
        }
    ]


async def test_missing_token_fails_without_asking_cloudflare() -> None:
    turnstile = TurnstileStub()

    assert await make_verifier(turnstile).verify("", CLIENT_IP) is False
    assert turnstile.requests == []


@pytest.mark.parametrize(
    ("stub", "reason"),
    [
        (TurnstileStub(error=httpx.ConnectTimeout("timeout")), "ConnectTimeout"),
        (TurnstileStub(response=httpx.Response(502, text="Bad Gateway")), "HTTP 502"),
        (TurnstileStub(response=httpx.Response(200, text="<html>")), "invalid_response"),
        # Chybný secret je chyba konfigurace serveru – nesmí se tvářit jako bot (403)
        (
            TurnstileStub(
                response=httpx.Response(
                    200, json={"success": False, "error-codes": ["invalid-input-secret"]}
                )
            ),
            "invalid-input-secret",
        ),
    ],
)
async def test_unavailable_or_misconfigured_cloudflare_raises(
    stub: TurnstileStub, reason: str
) -> None:
    with pytest.raises(TurnstileUnavailable, match=reason):
        await make_verifier(stub).verify(TURNSTILE_VALID_TOKEN, CLIENT_IP)
