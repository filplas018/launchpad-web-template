#!/bin/sh
# Záloha médií Directusu (volume <slug>_uploads, v kontejneru /backup/media) do Cloudflare R2.
#
# rclone sync zrcadlí /backup/media do <cíl>/current a nahrává jen změny. Soubory, které se od
# minulé zálohy změnily nebo byly smazány, se nepřepíší natrvalo, ale přesunou do
# <cíl>/archive/<datum_čas> – omylem smazaný nebo nahrazený soubor jde dohledat. Archivy starší než
# BACKUP_RETENTION_DAYS (výchozí 30) se mažou.
#
# Ruční spuštění: docker exec <slug>_backup backup-media.sh
# Denně se spouští přes backup-all.sh (po záloze databáze).
set -eu

LOG_NAME=backup-media
. /usr/local/bin/backup-lib.sh

SOURCE=/backup/media
# Cíl lze přepsat (např. lokální cestou pro test); výchozí je šifrovaný remote nad bucketem v R2
TARGET="${MEDIA_BACKUP_TARGET:-enc:media}"

setup_target "$TARGET"

if [ ! -d "$SOURCE" ]; then
  fail "zdrojová složka $SOURCE neexistuje"
fi

acquire_lock backup-media

log "Start: $SOURCE -> $TARGET/current (změněné a smazané soubory -> archive/$STAMP)"
rclone sync "$SOURCE" "$TARGET/current" \
  --backup-dir "$TARGET/archive/$STAMP" \
  --fast-list \
  --transfers 4 \
  --checkers 8 \
  --log-level INFO \
  --stats-one-line \
  --stats 1m
log "Synchronizace dokončena."
# Značka poslední úspěšné zálohy – čte ji backup-check.sh
echo "$STAMP" | rclone rcat "$TARGET/last-sync.txt"

CUTOFF="$(retention_cutoff)"
rclone lsf --dirs-only "$TARGET/archive" 2>/dev/null | while read -r dir; do
  name="${dir%/}"
  if [ "$name" \< "$CUTOFF" ]; then
    log "Mažu archiv $name (starší než $RETENTION_DAYS dní)"
    rclone purge "$TARGET/archive/$name"
  fi
done

log "Hotovo."
