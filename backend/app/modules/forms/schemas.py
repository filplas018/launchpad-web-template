from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

# Okrajové mezery se ořezávají před kontrolou délky – jméno ze samých mezer neprojde
ContactName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
ContactPhone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]
ContactMessage = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]


# Sloupec location_id je integer (int4) – větší ID by prošlo validací a spadlo až v INSERT (500)
MAX_LOCATION_ID = 2_147_483_647


class ContactForm(BaseModel):
    location_id: int | None = Field(
        default=None,
        gt=0,
        le=MAX_LOCATION_ID,
        description=(
            "ID místa (kolekce `locations` v Directusu) vybraného v bloku formuláře. Určuje jen "
            "příjemce na straně serveru – adresu příjemce klient nikdy neposílá."
        ),
    )
    name: ContactName
    email: EmailStr
    phone: ContactPhone = ""
    message: ContactMessage
    website: str = Field(
        default="",
        description="Honeypot – pole skryté přes CSS, člověk ho nechá prázdné.",
    )
    turnstile_token: str = Field(
        default="",
        # Token Cloudflare má nejvýš 2048 znaků (dokumentace siteverify)
        max_length=2048,
        description=(
            "Token z widgetu Cloudflare Turnstile. Prázdný, když je ochrana vypnutá "
            "(bez TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY)."
        ),
    )

    @property
    def is_spam(self) -> bool:
        # Bot vyplní každé pole; odpověď je pro něj stejná jako při úspěchu (README kap. 1)
        return self.website != ""


class StatusResponse(BaseModel):
    status: Literal["ok"]


class ErrorResponse(BaseModel):
    detail: str
