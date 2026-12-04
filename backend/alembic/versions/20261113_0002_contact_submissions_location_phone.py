"""Sloupce location_id (místo z bloku formuláře) a phone v app.contact_submissions.

Dosavadní záznamy pocházejí z formuláře bez výběru místa – dostanou location_id NULL a prázdný
telefon. Výchozí hodnota telefonu v DB zůstává: deploy migruje dřív, než nahradí běžící backend,
a starý backend telefon do INSERTu neposílá – bez výchozí hodnoty by formulář do restartu padal.

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-13 10:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "contact_submissions",
        sa.Column("location_id", sa.Integer(), nullable=True),
        schema="app",
    )
    op.add_column(
        "contact_submissions",
        sa.Column("phone", sa.String(length=40), server_default="", nullable=False),
        schema="app",
    )


def downgrade() -> None:
    op.drop_column("contact_submissions", "phone", schema="app")
    op.drop_column("contact_submissions", "location_id", schema="app")
