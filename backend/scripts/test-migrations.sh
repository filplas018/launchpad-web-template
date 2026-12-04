#!/bin/sh
# Test migrací (README kap. 6) proti PRÁZDNÉMU schématu `app` v databázi z DATABASE_URL:
#   upgrade head → downgrade base → upgrade head (odhalí rozbitý downgrade i migraci, která
#   nejde zopakovat) → check (modely a migrace se neliší).
# Spouští se z adresáře backend/: lokálně `uv run sh scripts/test-migrations.sh`,
# v kontejneru z targetu dev `sh scripts/test-migrations.sh`.
set -eu

cd "$(dirname "$0")/.."

: "${DATABASE_URL:?Nastav DATABASE_URL na testovací databázi (role app)}"

alembic upgrade head
alembic downgrade base
alembic upgrade head
alembic check
