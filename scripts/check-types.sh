#!/bin/sh
# Kontrola, že vygenerované a commitnuté typy odpovídají API a CMS (GitHub Actions tests.yml):
#
# >>> backend
#   - API: backend vypíše OpenAPI přes app.openapi() (bez běžícího serveru) → backend/openapi.json
#     → openapi-typescript → frontend/src/generated/api.ts
# <<< backend
#   - CMS: dočasný Postgres + Directus (projekt z .env.e2e), na který se aplikuje stav z cms/
#     (directus-sync push) → directus-sdk-typegen → frontend/src/generated/directus.ts
#   - git diff --exit-code – změna API nebo CMS bez přegenerovaných typů neprojde
#
# Předpoklady: Node (npm ci ve frontend/), Docker. Lokálně se typy generují přes make types.
# >>> backend
# Pro API navíc uv.
# <<< backend
set -eu

cd "$(dirname "$0")/.."
ENV_FILE=.env.e2e
COMPOSE="docker compose --env-file $ENV_FILE -f docker-compose.yml -f docker-compose.e2e.yml"

env_value() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

cleanup() {
  status=$?
  $COMPOSE down --volumes --remove-orphans > /dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

GENERATED="frontend/src/generated/"
# >>> backend
GENERATED="$GENERATED backend/openapi.json"

echo "==> API: OpenAPI z backendu a TypeScript typy"
(cd backend && uv run --frozen python -m app.openapi_export) > backend/openapi.json.tmp
mv backend/openapi.json.tmp backend/openapi.json
(cd frontend && npm run types:api)
# <<< backend

echo "==> CMS: dočasný Directus se stavem z cms/"
EDGE="$(env_value PROJECT_SLUG)_edge"
docker network inspect "$EDGE" > /dev/null 2>&1 || docker network create "$EDGE" > /dev/null
$COMPOSE down --volumes --remove-orphans > /dev/null 2>&1 || true
$COMPOSE build directus
$COMPOSE up -d --wait --wait-timeout 300 directus
$COMPOSE exec -T directus directus-sync push

# Generátor běží v kontejneru v síti projektu (Directus není publikovaný na hostitele)
docker run --rm --network "$EDGE" --user "$(id -u):$(id -g)" \
  -v "$PWD/frontend:/app" -w /app -e HOME=/tmp \
  -e DIRECTUS_URL="http://$(env_value PROJECT_SLUG)_directus:8055" \
  -e DIRECTUS_TOKEN="$(env_value DIRECTUS_ADMIN_TOKEN)" \
  node:24.22.3-alpine npm run types:cms

echo "==> Rozdíly proti commitnutým typům"
if ! git diff --exit-code -- $GENERATED; then
  echo "::error::Vygenerované typy neodpovídají API nebo CMS – spusťte make types a commitněte $GENERATED."
  exit 1
fi
echo "Typy jsou aktuální."
