#!/bin/sh
# Vypíše Caddy blok projektu pro hetzner-proxy vyplněný z .env (PROJECT_SLUG, SITE_DOMAIN).
# Volá ho `make caddy-snippet` (vkládá se ručně PR do hetzner-proxy/Caddyfile a Caddyfile.local)
# a E2E (docker-compose.e2e.yml – vlastní Caddy se stejným směrováním jako produkce).
#
#   sh deploy/render-caddy-snippet.sh [soubor .env]   (výchozí .env)
#
# Při SITE_ENV=local přidá blok Mailpitu (mail.<SITE_DOMAIN>).
set -eu

cd "$(dirname "$0")/.."
ENV_FILE="${1:-.env}"

# Hodnota proměnné z .env (bez načítání celého souboru do shellu – .env může obsahovat cokoliv)
env_value() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

PROJECT_SLUG="$(env_value PROJECT_SLUG)"
SITE_DOMAIN="$(env_value SITE_DOMAIN)"
SITE_ENV="$(env_value SITE_ENV)"

case "$PROJECT_SLUG" in
  '' | *[!a-z0-9]*) echo "PROJECT_SLUG v $ENV_FILE musí být neprázdný a jen [a-z0-9] (je '$PROJECT_SLUG')" >&2; exit 1 ;;
esac
case "$SITE_DOMAIN" in
  '' | *[!a-z0-9.:-]*) echo "SITE_DOMAIN v $ENV_FILE musí být doména bez schématu (je '$SITE_DOMAIN')" >&2; exit 1 ;;
esac

render() {
  sed -e "s/\${PROJECT_SLUG}/$PROJECT_SLUG/g" -e "s/\${SITE_DOMAIN}/$SITE_DOMAIN/g" "$1"
}

render deploy/Caddyfile.snippet
if [ "$SITE_ENV" = "local" ]; then
  render deploy/Caddyfile.local.snippet
fi
