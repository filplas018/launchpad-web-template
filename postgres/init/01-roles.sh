#!/bin/sh
# Role a schémata jedné databáze ${POSTGRES_DB} (= PROJECT_SLUG). Skripty v postgres/init spouští
# entrypoint image postgres JEN při prvním vytvoření volume (prázdný datový adresář) v abecedním
# pořadí – pozdější změna hesel v .env se do databáze nepromítne, mění se ručně: ALTER ROLE … PASSWORD '…';
#
#   POSTGRES_USER  superuser – zálohy a správa, aplikace ho nepoužívají
#   directus       vlastník schématu public – tabulky Directusu (tento skript)
#   app            vlastník schématu app – FastAPI / Alembic (02-app.sh, jen projekt s backendem)
#
# Role na cizí schéma nevidí (REVOKE USAGE), databázi otevřou jen aplikační role a superuser.
set -eu

: "${DIRECTUS_DB_PASSWORD:?chybí DIRECTUS_DB_PASSWORD (.env)}"

psql -v ON_ERROR_STOP=1 --no-psqlrc \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set db="$POSTGRES_DB" \
  --set directus_password="$DIRECTUS_DB_PASSWORD" <<'SQL'
CREATE ROLE directus LOGIN PASSWORD :'directus_password';

-- Do databáze se připojí jen aplikační role (a superuser)
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
GRANT CONNECT, TEMPORARY ON DATABASE :"db" TO directus;

-- public: výhradně Directus
ALTER SCHEMA public OWNER TO directus;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER ROLE directus SET search_path = public;
SQL

echo "[init] Role directus a schéma public připravené v databázi $POSTGRES_DB."
