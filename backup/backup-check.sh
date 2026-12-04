#!/bin/sh
# Kontrola záloh – spouští ji deploy a denní workflow na GitHubu (.github/workflows/backup-check.yml).
#
#   backup-check.sh          ověří, že jde do cíle záloh zapisovat a mazat (klíče, oprávnění, bucket)
#   backup-check.sh <hodin>  navíc ověří, že poslední záloha DB i media není starší než <hodin>
#
# Při problému skončí nenulovým kódem a vypíše důvod.
set -eu

LOG_NAME=backup-check
. /usr/local/bin/backup-lib.sh

DB_TARGET="${DB_BACKUP_TARGET:-r2:${R2_BUCKET:-}/db}"
MEDIA_TARGET="${MEDIA_BACKUP_TARGET:-r2:${R2_BUCKET:-}/media}"

setup_r2 "$DB_TARGET"
setup_r2 "$MEDIA_TARGET"

# Zkušební zápis a smazání – stejná oprávnění, jaká potřebuje záloha a úklid starých záloh
TEST_FILE="$DB_TARGET/.backup-check"
if ! echo "$STAMP" | rclone rcat "$TEST_FILE" 2>&1; then
  fail "nelze zapsat do $DB_TARGET"
fi
if ! rclone deletefile "$TEST_FILE" 2>&1; then
  fail "nelze mazat v $DB_TARGET (token potřebuje Object Read & Write)"
fi
log "Zápis i mazání v cíli záloh funguje."

if [ $# -eq 0 ]; then
  exit 0
fi

MAX_AGE_HOURS="$1"
case "$MAX_AGE_HOURS" in
  '' | *[!0-9]* | 0) fail "stáří v hodinách musí být celé číslo alespoň 1 (je '$MAX_AGE_HOURS')" ;;
esac
CUTOFF="$(date -d "@$(( $(date +%s) - MAX_AGE_HOURS * 3600 ))" +%Y-%m-%d_%H-%M-%S)"

last_dump="$(rclone lsf --files-only "$DB_TARGET" 2>/dev/null \
  | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}\.dump$' | sort | tail -n 1)"
if [ -z "$last_dump" ]; then
  fail "v $DB_TARGET není žádná záloha databáze"
fi
if [ "${last_dump%.dump}" \< "$CUTOFF" ]; then
  fail "poslední záloha databáze je z ${last_dump%.dump} – starší než $MAX_AGE_HOURS h"
fi

# Značku zapisuje backup-media.sh po každé úspěšné synchronizaci
last_sync="$(rclone cat "$MEDIA_TARGET/last-sync.txt" 2>/dev/null || true)"
if [ -z "$last_sync" ]; then
  fail "v $MEDIA_TARGET chybí last-sync.txt – záloha media ještě neproběhla"
fi
if [ "$last_sync" \< "$CUTOFF" ]; then
  fail "poslední záloha media je z $last_sync – starší než $MAX_AGE_HOURS h"
fi

log "OK: poslední záloha databáze ${last_dump%.dump}, media $last_sync."
