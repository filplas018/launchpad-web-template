#!/bin/sh
# Nasazení na produkční server. Spouští ho GitHub Actions (.github/workflows/deploy.yml) přes SSH
# z kořene projektu (/home/deployer/<slug>) poté, co zapíše .env ze secretu PRODUCTION_ENV
# (+ IMAGE_REGISTRY a IMAGE_TAG), a to pod zámkem sdíleným se všemi projekty na serveru:
#
#   flock /tmp/forpsi-deploy.lock sh deploy/deploy.sh
#
# Image se jen stahují z GHCR (build.yml), na serveru se nic nebuildí.
# Každá chyba ukončí skript nenulovým kódem -> běh workflow skončí červeně a GitHub pošle e-mail.
# Řádky "::error::" a "::warning::" zobrazí GitHub jako anotace v přehledu běhu.
#
# Postup:
#   1. kontrola .env – chybí-li povinná proměnná, nic se nenasadí (běžící aplikace zůstane)
#   2. stažení image, záloha DB a médií (běží-li postgres) – migrace nikdy bez čerstvé zálohy
# >>> backend
#   3. postgres + redis, migrace Alembicu PŘED startem nového backendu, Directus (migruje své
# <<< backend
# >>> no-backend
#   3. postgres, Directus (migruje své
# <<< no-backend
#      systémové tabulky při startu), directus-sync (schéma, role, oprávnění, Flows z image)
#      a výchozí obsah do prázdného CMS (cms/seed)
#   4. zbytek kompozice, kontroly (health endpointy, kontejnery, zápis do R2), úklid imagí
set -eu

cd "$(dirname "$0")/.."
ENV_FILE=.env
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
# --wait čeká na healthchecky; Directus při prvním startu zakládá tabulky
WAIT="--wait --wait-timeout 300"
# Služby kompozice: databázové (start před migracemi) a ty, jejichž logy pomůžou při selhání startu
DATA_SERVICES="postgres"
APP_SERVICES="frontend"
# >>> backend
DATA_SERVICES="$DATA_SERVICES redis"
APP_SERVICES="$APP_SERVICES backend"
# <<< backend

error() {
  echo "::error::$*"
}

warning() {
  echo "::warning::$*"
}

step() {
  echo
  echo "==> $*"
}

env_value() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

container_running() {
  [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null || true)" = "true" ]
}

failed=0

step "Kontrola .env"
if [ ! -f "$ENV_FILE" ]; then
  error "Chybí $ENV_FILE (zapisuje ho deploy.yml ze secretu PRODUCTION_ENV)."
  exit 1
fi
missing=""
required="PROJECT_SLUG SITE_DOMAIN SITE_ENV DB_HOST_PORT IMAGE_REGISTRY IMAGE_TAG
  POSTGRES_USER POSTGRES_PASSWORD DIRECTUS_DB_PASSWORD
  DIRECTUS_SECRET ADMIN_EMAIL ADMIN_PASSWORD DIRECTUS_ADMIN_TOKEN DIRECTUS_READ_TOKEN REVALIDATION_SECRET
  CONTACT_EMAIL_TO MAIL_FROM MAIL_FROM_NAME BREVO_API_KEY BREVO_SMTP_LOGIN BREVO_SMTP_KEY"
# >>> backend
required="$required APP_DB_PASSWORD RATE_LIMIT_SECRET"
# <<< backend
for key in $required; do
  [ -n "$(env_value "$key")" ] || missing="$missing $key"
done
if [ -n "$missing" ]; then
  error "V secretu PRODUCTION_ENV chybí nebo jsou prázdné:$missing. Nasazení přerušeno, běžící aplikace zůstává beze změny."
  exit 1
fi
SLUG="$(env_value PROJECT_SLUG)"
case "$SLUG" in
  *[!a-z0-9]*) error "PROJECT_SLUG smí obsahovat jen [a-z0-9] (je '$SLUG')."; exit 1 ;;
esac
missing_r2=""
for key in R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; do
  [ -n "$(env_value "$key")" ] || missing_r2="$missing_r2 $key"
done
# Zálohy v R2 jen šifrované: s R2 jsou klíče povinné (bez nich by záloha před nasazením selhala)
if [ -z "$missing_r2" ]; then
  missing_crypt=""
  for key in BACKUP_CRYPT_PASSWORD BACKUP_CRYPT_SALT; do
    [ -n "$(env_value "$key")" ] || missing_crypt="$missing_crypt $key"
  done
  if [ -n "$missing_crypt" ]; then
    error "V secretu PRODUCTION_ENV chybí klíče šifrování záloh:$missing_crypt (backup/README.md). Nasazení přerušeno, běžící aplikace zůstává beze změny."
    exit 1
  fi
fi
# Cloudflare Turnstile: jen jeden z klíčů = každé odeslání formuláře skončí chybou ověření
# (secret bez widgetu), nebo widget bez kontroly na serveru
turnstile_site_key="$(env_value TURNSTILE_SITE_KEY)"
turnstile_secret_key="$(env_value TURNSTILE_SECRET_KEY)"
if [ "${turnstile_site_key:+set}" != "${turnstile_secret_key:+set}" ]; then
  error "V PRODUCTION_ENV musí být TURNSTILE_SITE_KEY i TURNSTILE_SECRET_KEY, nebo ani jeden. Nasazení přerušeno, běžící aplikace zůstává beze změny."
  exit 1
fi
if [ -z "$turnstile_secret_key" ]; then
  warning "Cloudflare Turnstile je vypnutý (prázdné TURNSTILE_SITE_KEY a TURNSTILE_SECRET_KEY) – formuláře chrání jen honeypot a rate limit."
fi
echo "OK ($SLUG, image $(env_value IMAGE_TAG))"

step "Stažení image z GHCR"
if ! $COMPOSE pull --quiet; then
  error "Stažení image selhalo (výpis výše) – existuje build pro tento commit (build.yml)? Běžící aplikace zůstává beze změny."
  exit 1
fi

step "Záloha před nasazením"
# Jednorázový kontejner z nového image a s novým .env – běžící <slug>_backup má proměnné z .env
# při svém startu (tedy ještě ty staré)
if [ -n "$missing_r2" ]; then
  warning "Záloha před nasazením přeskočena – v PRODUCTION_ENV chybí:$missing_r2"
elif container_running "${SLUG}_postgres"; then
  if ! $COMPOSE run --rm --no-deps -T --entrypoint backup-all.sh backup; then
    error "Záloha před nasazením selhala (výpis výše). Nasazení přerušeno – migrace by běžely bez čerstvé zálohy. Běžící aplikace zůstává beze změny."
    exit 1
  fi
else
  echo "Databáze zatím neběží (první nasazení) – není co zálohovat, přeskakuji."
fi

# Síť projektu pro Caddy (docker-compose.yml, external) – při prvním nasazení ještě neexistuje.
# Caddy z forpsi-proxy se k ní připojuje ve svém docker-compose.yml.
docker network inspect "${SLUG}_edge" > /dev/null 2>&1 || docker network create "${SLUG}_edge" > /dev/null

step "Databáze ($DATA_SERVICES)"
if ! $COMPOSE up -d $WAIT $DATA_SERVICES; then
  error "Databázové služby ($DATA_SERVICES) nenastartovaly (výpis výše)."
  $COMPOSE logs --tail 80 $DATA_SERVICES || true
  exit 1
fi
# >>> backend

step "Migrace databáze (Alembic) před startem nového backendu"
if ! $COMPOSE run --rm --no-deps -T backend alembic upgrade head; then
  error "Migrace selhala (výpis výše). Starý backend dál běží nad původním schématem; při částečně provedené migraci obnovte zálohu z kroku výše."
  exit 1
fi
# <<< backend

step "Directus"
# Při startu migruje své systémové tabulky; první start založí admina a jeho token
if ! $COMPOSE up -d $WAIT directus; then
  error "Directus nenastartoval (výpis výše)."
  $COMPOSE logs --tail 80 directus || true
  exit 1
fi

step "Stav Directusu z cms/ (directus-sync)"
# Plán změn do logu, pak aplikace. Na produkci se schéma v adminu nemění – změna by se tu přepsala.
if ! $COMPOSE exec -T directus directus-sync diff; then
  error "directus-sync diff selhal (výpis výše) – token admina (DIRECTUS_ADMIN_TOKEN) nebo nekompatibilní verze."
  exit 1
fi
if ! $COMPOSE exec -T directus directus-sync push; then
  error "directus-sync push selhal (výpis výše) – schéma nebo konfigurace Directusu může být aplikovaná jen částečně."
  exit 1
fi
# Token nasazení patří servisnímu uživateli, ne adminovi (zablokování admina nerozbije nasazení)
if ! $COMPOSE exec -T directus node /directus/access/deploy-token.mjs; then
  error "Přesun tokenu nasazení na servisního uživatele selhal (výpis výše)."
  exit 1
fi
# Token, kterým frontend a backend čtou obsah (veřejná role vidí jen obrázky a videa)
if ! $COMPOSE exec -T directus node /directus/access/web-reader.mjs; then
  error "Nastavení uživatele „Web – čtení“ selhalo (výpis výše) – web nemusí načíst obsah z Directusu."
  exit 1
fi

step "Výchozí obsah webu (jen do prázdného Directusu)"
# Při prvním nasazení vyplní stránky a fotky z cms/seed; jakmile obsah existuje, nic nemění
if ! $COMPOSE exec -T directus node /directus/seed/seed.mjs; then
  error "Nahrání výchozího obsahu selhalo (výpis výše) – další nasazení seed zopakuje a doplní jen to, co chybí."
  exit 1
fi

step "Spuštění zbytku kompozice"
if ! $COMPOSE up -d $WAIT --remove-orphans; then
  error "docker compose up selhal nebo kontejner neprošel healthcheckem (výpis výše)."
  $COMPOSE ps -a || true
  $COMPOSE logs --tail 80 $APP_SERVICES || true
  exit 1
fi

step "Kontroly"
# Healthchecky už prošly (--wait); tady navíc přímo endpointy, na které směruje Caddy
# >>> backend
if $COMPOSE exec -T backend python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=10)"; then
  echo "Backend /api/health: OK"
else
  error "Backend neodpovídá na /api/health (DB nebo Redis nedostupné?)."
  $COMPOSE logs --tail 80 backend || true
  failed=1
fi
# <<< backend
if $COMPOSE exec -T frontend node -e "fetch('http://127.0.0.1:3000/').then((r) => process.exit(r.status === 200 ? 0 : 1), () => process.exit(1))"; then
  echo "Frontend /: HTTP 200"
else
  error "Frontend nevrací na / HTTP 200 (Directus nedostupný nebo chyba renderu)."
  $COMPOSE logs --tail 80 frontend || true
  failed=1
fi
# Health ověří databázi, úložiště i přihlášení do SMTP (BREVO_SMTP_LOGIN/KEY)
if $COMPOSE exec -T directus wget -qO /dev/null http://127.0.0.1:8055/server/health; then
  echo "Directus /server/health: OK"
else
  error "Directus /server/health hlásí chybu (databáze, úložiště nebo SMTP – log níže)."
  $COMPOSE logs --tail 40 directus || true
  failed=1
fi
for service in $APP_SERVICES directus $DATA_SERVICES backup; do
  container="${SLUG}_$service"
  if container_running "$container"; then
    echo "$container: běží"
  else
    error "Kontejner $container neběží. Logy níže."
    docker logs --tail 80 "$container" 2>&1 || true
    failed=1
  fi
done

step "Kontrola záloh"
if [ -n "$missing_r2" ]; then
  error "Zálohy do Cloudflare R2 nefungují – v PRODUCTION_ENV chybí:$missing_r2. Aplikace je nasazená, ale nic se nezálohuje."
  failed=1
elif ! docker exec "${SLUG}_backup" backup-check.sh; then
  error "Zálohy do Cloudflare R2 nefungují – nelze zapisovat do bucketu (klíče, oprávnění tokenu nebo název bucketu). Aplikace je nasazená."
  failed=1
fi

step "Úklid nepoužívaných imagí"
# -a: i staré tagy sha-…, ne jen nepojmenované vrstvy – jinak se image hromadí s každým nasazením.
# Smaže každý image bez kontejneru (i jiných projektů); bezpečné, protože deploy běží pod zámkem
# sdíleným se všemi projekty na serveru. Starší image zůstávají v GHCR (rollback = ruční deploy
# staršího commitu je stáhne znovu).
docker image prune -af || warning "Úklid Docker imagí selhal (nasazení tím neovlivněno)."

if [ "$failed" -ne 0 ]; then
  echo
  echo "Nasazení doběhlo, ale některé kontroly selhaly (viz ::error:: výše)."
  exit 1
fi
echo
echo "Nasazení úspěšně dokončeno."
