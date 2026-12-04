from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Identity, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base


class ContactSubmission(Base):
    """Odeslaný kontaktní formulář. IP odesílatele se záměrně neukládá (GDPR, README kap. 4)."""

    __tablename__ = "contact_submissions"
    # eager_defaults: created_at z DB se načte už v INSERT … RETURNING, bez dalšího dotazu
    __mapper_args__ = {"eager_defaults": True}  # noqa: RUF012

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    # Místo z bloku formuláře (ID v kolekci `locations` Directusu); bez místa = NULL.
    # Bez cizího klíče – Directus má vlastní databázi a místo se může později smazat.
    location_id: Mapped[int | None] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(120))
    # 320 = maximální délka e-mailové adresy (64 lokální část + @ + 255 doména)
    email: Mapped[str] = mapped_column(String(320))
    # Nepovinný telefon; nevyplněný = prázdný řetězec (výchozí hodnota v DB kvůli migraci, viz 0002)
    phone: Mapped[str] = mapped_column(String(40), server_default="")
    message: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
