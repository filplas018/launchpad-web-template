#!/bin/sh
# Záloha databáze PostgreSQL do Cloudflare R2.
#
# pg_dump vytvoří konzistentní snímek celé databáze (jedna transakce – běžící aplikace ho
# nenaruší) ve formátu custom (komprimovaný, obnova přes pg_restore). Dump se nejdřív uloží
# lokálně a ověří (pg_restore --list), teprve pak se nahraje jako <cíl>/<datum_čas>.dump –
# nedokončený nebo poškozený dump se do zálohy nedostane. Dumpy starší než
# BACKUP_RETENTION_DAYS (výchozí 30) se po úspěšném nahrání mažou.
#
# Ruční spuštění: docker exec <slug>_backup backup-db.sh
# Denně se spouští přes backup-all.sh (před zálohou media).
set -eu

LOG_NAME=backup-db
. /usr/local/bin/backup-lib.sh

# Cíl lze přepsat (např. lokální cestou pro test); výchozí je šifrovaný remote nad bucketem v R2
TARGET="${DB_BACKUP_TARGET:-enc:db}"
FILE_NAME="$STAMP.dump"

setup_target "$TARGET"

# Připojení k DB přes standardní proměnné libpq (nastavuje compose z POSTGRES_*)
for var in PGHOST PGUSER PGPASSWORD PGDATABASE; do
  eval "value=\${$var:-}"
  if [ -z "$value" ]; then
    fail "chybí proměnná $var (nastavuje ji compose z POSTGRES_*)"
  fi
done

acquire_lock backup-db

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
DUMP="$WORK_DIR/$FILE_NAME"

log "Start: databáze $PGDATABASE@$PGHOST -> $TARGET/$FILE_NAME"
pg_dump --format=custom --file="$DUMP" || fail "pg_dump selhal (viz chyba výše)"
# Kontrola, že je dump kompletní a čitelný
pg_restore --list "$DUMP" > /dev/null || fail "dump je poškozený, nenahrávám ho"
log "Dump vytvořen a ověřen ($(du -h "$DUMP" | cut -f1)), nahrávám."

rclone copyto "$DUMP" "$TARGET/$FILE_NAME" --log-level NOTICE || fail "nahrání dumpu selhalo"
log "Nahráno."

# Úklid starých dumpů – jen po úspěšném nahrání, takže vždy zůstane aspoň dnešní záloha.
# Maže se jen to, co odpovídá názvu dumpu (cizí soubory v cíli zůstanou).
CUTOFF="$(retention_cutoff)"
rclone lsf --files-only "$TARGET" 2>/dev/null | while read -r name; do
  case "$name" in
    [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]_[0-9][0-9]-[0-9][0-9]-[0-9][0-9].dump)
      if [ "${name%.dump}" \< "$CUTOFF" ]; then
        log "Mažu dump $name (starší než $RETENTION_DAYS dní)"
        rclone deletefile "$TARGET/$name"
      fi
      ;;
  esac
done

log "Hotovo."
