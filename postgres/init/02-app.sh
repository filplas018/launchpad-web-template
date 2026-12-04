#!/bin/sh
# Role app a schéma app pro backend (FastAPI / Alembic, search_path=app) – jen projekt s backendem,
# v projektu bez backendu tento soubor neexistuje. Spouští se po 01-roles.sh, jen při prvním
# vytvoření volume (viz 01-roles.sh).
set -eu

: "${APP_DB_PASSWORD:?chybí APP_DB_PASSWORD (.env)}"

psql -v ON_ERROR_STOP=1 --no-psqlrc \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set db="$POSTGRES_DB" \
  --set app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE app LOGIN PASSWORD :'app_password';
GRANT CONNECT, TEMPORARY ON DATABASE :"db" TO app;

-- app: výhradně FastAPI / Alembic
CREATE SCHEMA app AUTHORIZATION app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
ALTER ROLE app SET search_path = app;
SQL

echo "[init] Role app a schéma app připravené v databázi $POSTGRES_DB."
