"""Příjemce formuláře: e-mail místa z Directusu (kolekce `locations`) vybraného v bloku formuláře.

Redaktor v CMS u bloku formuláře zvolí místo a jeho e-mail si mění v administraci; backend ho čte
při každém odeslání. Formulář bez místa, nedostupný Directus, chyba (i 403/404 u neznámého či
nepublikovaného místa) nebo místo bez platného e-mailu → záložní adresa z prostředí
(CONTACT_EMAIL_TO), formulář se kvůli CMS neztratí. Odesílatel posílá jen ID místa, nikdy adresu.
"""

import httpx
import structlog
from pydantic import BaseModel, EmailStr, ValidationError

# Directus je ve stejné síti – dlouhé čekání by zdrželo odpověď formuláře, záloha je po ruce
DIRECTUS_TIMEOUT_SECONDS = 3

# Do logu jde jen ID místa a důvod zálohy – nikdy adresa ani obsah odpovědi
logger = structlog.get_logger(__name__)


class _Location(BaseModel):
    email: EmailStr | None = None


class _LocationResponse(BaseModel):
    data: _Location


class RecipientResolver:
    def __init__(
        self, client: httpx.AsyncClient, directus_url: str, read_token: str, fallback: str
    ) -> None:
        self.client = client
        self.locations_url = f"{directus_url.rstrip('/')}/items/locations"
        # Token uživatele „Web – čtení“ (cms/access/web-reader.mjs); veřejná role vidí jen
        # obrázky a videa
        self.headers = {"Authorization": f"Bearer {read_token}"}
        self.fallback = fallback

    async def resolve(self, location_id: int | None) -> str:
        if location_id is None:
            return self.fallback
        email, reason = await self._fetch_email(location_id)
        if email is None:
            logger.warning("contact_recipient_fallback", location_id=location_id, reason=reason)
            return self.fallback
        return email

    async def _fetch_email(self, location_id: int) -> tuple[str | None, str]:
        # Role „Web – čtení“ vidí jen publikovaná místa (ostatní 403)
        try:
            response = await self.client.get(
                f"{self.locations_url}/{location_id}",
                params={"fields": "email"},
                headers=self.headers,
                timeout=DIRECTUS_TIMEOUT_SECONDS,
            )
        except httpx.HTTPError as exc:
            return None, type(exc).__name__
        if response.is_error:
            return None, f"HTTP {response.status_code}"
        try:
            location = _LocationResponse.model_validate_json(response.content).data
        except ValidationError:
            return None, "invalid_response"
        if location.email is None:
            return None, "missing_email"
        return location.email, ""
