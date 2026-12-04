"""Konfigurace aplikace z proměnných prostředí (bez prefixu, viz `.env.example` v rootu).

Nastavení se načítá až při startu aplikace (`get_settings()` v lifespan), ne při importu modulů –
export OpenAPI (`python -m app.openapi_export`) a `alembic heads` tak fungují bez secretů.
"""

from functools import lru_cache
from typing import Literal, Self

from pydantic import (
    AnyHttpUrl,
    EmailStr,
    Field,
    PostgresDsn,
    RedisDsn,
    SecretStr,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict

Environment = Literal["local", "staging", "production"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=False, extra="ignore")

    # Stejné hodnoty jako SITE_ENV frontendu; řídí formát logů (local = barevná konzole, jinak JSON)
    environment: Environment = "production"

    # postgresql+psycopg://app:<heslo>@<slug>_postgres:5432/<slug> – role app, search_path=app
    database_url: PostgresDsn
    redis_url: RedisDsn
    # Klíč HMAC pro hash IP v rate limitu; krátký klíč by šel hrubou silou zpětně spárovat s IP
    rate_limit_secret: SecretStr = Field(min_length=32)
    # Cloudflare Turnstile u formulářů; prázdné = vypnuto (jen honeypot a rate limit).
    # Pár s TURNSTILE_SITE_KEY frontendu – deploy.sh hlídá, že jsou vyplněné oba, nebo žádný.
    turnstile_secret_key: SecretStr = SecretStr("")

    # Prázdné = Sentry vypnuté
    sentry_dsn: str = ""

    # smtp = Mailpit (lokál, bez autentizace), brevo = transakční API Brevo (produkce)
    email_backend: Literal["smtp", "brevo"]
    smtp_host: str = ""
    smtp_port: int = 1025
    brevo_api_key: SecretStr = SecretStr("")
    mail_from: EmailStr
    mail_from_name: str = "Web"

    # Directus uvnitř proxy-net (http://<slug>_directus:8055) – odtud se čte příjemce formuláře
    directus_internal_url: AnyHttpUrl
    # Token uživatele „Web – čtení“ (cms/access/web-reader.mjs) – veřejná role vidí jen obrázky
    # a videa
    directus_read_token: SecretStr = Field(min_length=32)
    # Záložní příjemce formulářů: blok formuláře bez místa, nedostupný Directus nebo místo
    # bez platného e-mailu
    contact_email_to: EmailStr

    @model_validator(mode="after")
    def _check_email_backend(self) -> Self:
        # Chybějící přístup k e-mailu se má projevit při startu, ne až při prvním odeslání formuláře
        if self.email_backend == "smtp" and not self.smtp_host:
            raise ValueError("EMAIL_BACKEND=smtp vyžaduje SMTP_HOST")
        if self.email_backend == "brevo" and not self.brevo_api_key.get_secret_value():
            raise ValueError("EMAIL_BACKEND=brevo vyžaduje BREVO_API_KEY")
        return self


@lru_cache
def get_settings() -> Settings:
    # Povinné hodnoty doplní pydantic-settings z prostředí
    return Settings()
