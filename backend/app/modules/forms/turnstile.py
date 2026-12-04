"""Cloudflare Turnstile: ověření tokenu z widgetu formuláře přes siteverify (README kap. 1).

Token je jednorázový a platí 5 minut. Odmítnutý token (bot, prošlý nebo už použitý token) =
`False` → formulář vrátí 403. Nedostupný Cloudflare nebo chybný secret = `TurnstileUnavailable`
→ 503 a Sentry: ochrana se neobchází (fail-closed jako rate limit), zpráva se neuloží.
"""

import httpx
import structlog
from pydantic import BaseModel, Field, ValidationError

SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
TURNSTILE_TIMEOUT_SECONDS = 5
# Chybný nebo chybějící secret je chyba konfigurace serveru, ne podezřelý odesílatel
CONFIG_ERROR_CODES = frozenset({"missing-input-secret", "invalid-input-secret"})

# Do logu jde jen výsledek a kódy chyb Cloudflare – nikdy token ani IP
logger = structlog.get_logger(__name__)


class TurnstileUnavailable(Exception):
    """Ověření nešlo provést (výpadek Cloudflare, chybná odpověď nebo konfigurace)."""


class _SiteverifyResponse(BaseModel):
    success: bool
    error_codes: list[str] = Field(default_factory=list, alias="error-codes")


class TurnstileVerifier:
    def __init__(self, client: httpx.AsyncClient, secret: str) -> None:
        self.client = client
        self.secret = secret

    async def verify(self, token: str, remote_ip: str | None) -> bool:
        if not token:
            logger.info("turnstile_missing_token")
            return False
        data = {"secret": self.secret, "response": token}
        if remote_ip:
            data["remoteip"] = remote_ip
        try:
            response = await self.client.post(
                SITEVERIFY_URL, data=data, timeout=TURNSTILE_TIMEOUT_SECONDS
            )
        except httpx.HTTPError as exc:
            raise TurnstileUnavailable(type(exc).__name__) from exc
        if response.is_error:
            raise TurnstileUnavailable(f"HTTP {response.status_code}")
        try:
            result = _SiteverifyResponse.model_validate_json(response.content)
        except ValidationError as exc:
            raise TurnstileUnavailable("invalid_response") from exc
        if CONFIG_ERROR_CODES.intersection(result.error_codes):
            raise TurnstileUnavailable(", ".join(result.error_codes))
        if not result.success:
            logger.info("turnstile_rejected", error_codes=result.error_codes)
        return result.success
