#!/bin/sh
# End-to-end testy (Playwright, Chromium) proti celé aplikaci v produkčních image za Caddy –
# spouští je GitHub Actions (.github/workflows/tests.yml) i lokálně: make e2e
#
#   1. vyrenderuje Caddyfile (globální volby + deploy/Caddyfile.snippet z .env.e2e)
#   2. postaví a spustí kompozici (docker-compose.yml + docker-compose.e2e.yml, projekt z .env.e2e)
#      ve stejném pořadí jako deploy/deploy.sh: DB → migrace → Directus → directus-sync push → výchozí
#      obsah (cms/seed) → zbytek
#   3. pustí Playwright z frontend/ na hostiteli proti https://<SITE_DOMAIN>
#   4. kontejnery i volumes vždy smaže
#
# Předpoklady: Docker, Node (npm ci ve frontend/ a prohlížeč: npx playwright install chromium).
# Výsledky: frontend/playwright-report (HTML), frontend/test-results.
set -eu

cd "$(dirname "$0")/.."
ENV_FILE=.env.e2e
COMPOSE="docker compose --env-file $ENV_FILE -f docker-compose.yml -f docker-compose.e2e.yml"
WAIT="--wait --wait-timeout 300"

env_value() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

# Bez backendu jen postgres, frontend, directus a caddy
DATA_SERVICES="postgres"
LOG_SERVICES="frontend directus caddy"
# >>> backend
DATA_SERVICES="$DATA_SERVICES redis"
LOG_SERVICES="$LOG_SERVICES backend"
# <<< backend

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "==> Logy aplikace (selhání)"
    $COMPOSE logs --no-color --tail 60 $LOG_SERVICES 2>&1 || true
  fi
  $COMPOSE down --volumes --remove-orphans > /dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

# Zbytky po předchozím přerušeném běhu (data začínají vždy načisto)
$COMPOSE down --volumes --remove-orphans > /dev/null 2>&1 || true
EDGE="$(env_value PROJECT_SLUG)_edge"
docker network inspect "$EDGE" > /dev/null 2>&1 || docker network create "$EDGE" > /dev/null

echo "==> Caddyfile (deploy/Caddyfile.snippet z $ENV_FILE)"
mkdir -p .rendered
{
  # Certifikáty *.localhost z vlastní CA Caddy; do systému kontejneru ji neinstalovat
  printf '{\n\tskip_install_trust\n}\n\n'
  sh deploy/render-caddy-snippet.sh "$ENV_FILE"
} > .rendered/Caddyfile.e2e

echo "==> Build image"
$COMPOSE build

echo "==> Databáze, Directus a jeho stav z cms/"
$COMPOSE up -d $WAIT $DATA_SERVICES
# >>> backend
$COMPOSE run --rm --no-deps -T backend alembic upgrade head
# <<< backend
$COMPOSE up -d $WAIT directus
$COMPOSE exec -T directus directus-sync push
$COMPOSE exec -T directus node /directus/access/deploy-token.mjs
$COMPOSE exec -T directus node /directus/access/web-reader.mjs
$COMPOSE exec -T directus node /directus/seed/seed.mjs

echo "==> Zbytek kompozice (frontend, Mailpit, Caddy …)"
$COMPOSE up -d $WAIT

SITE_DOMAIN="$(env_value SITE_DOMAIN)"
export E2E_BASE_URL="https://$SITE_DOMAIN"
export E2E_CMS_URL="https://cms.$SITE_DOMAIN"
export E2E_ADMIN_TOKEN="$(env_value DIRECTUS_ADMIN_TOKEN)"
export E2E_ADMIN_EMAIL="$(env_value ADMIN_EMAIL)"
export E2E_MAILPIT_URL="http://127.0.0.1:8025"

echo "==> Playwright proti $E2E_BASE_URL"
# V subshellu – úklid (trap) pracuje s cestami relativně ke kořeni repozitáře
(cd frontend && npm run e2e)
