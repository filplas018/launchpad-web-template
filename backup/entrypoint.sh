#!/bin/sh
set -eu

# BusyBox crond spouští úlohy bez proměnných prostředí kontejneru – uložíme je do souboru,
# který si skripty záloh načtou (jen proměnné potřebné pro zálohy, soubor čitelný jen pro root)
umask 077
export -p \
  | grep -E "^export (R2_[A-Z_]+|[A-Z_]*BACKUP_[A-Z_]+|PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE|TZ)=" \
  > /etc/backup.env || true

echo "[backup] Kontejner pro zálohy do Cloudflare R2 je připravený. Naplánované úlohy:"
grep -v '^\s*#' /etc/crontabs/root | grep -v '^\s*$' | sed 's/^/[backup]   /' || true

if [ -z "${R2_BUCKET:-}" ] && { [ -z "${DB_BACKUP_TARGET:-}" ] || [ -z "${MEDIA_BACKUP_TARGET:-}" ]; }; then
  echo "[backup] UPOZORNĚNÍ: chybí R2_* proměnné v .env – zálohy se nepodaří nahrát."
fi
if { [ -z "${DB_BACKUP_TARGET:-}" ] || [ -z "${MEDIA_BACKUP_TARGET:-}" ]; } \
  && { [ -z "${BACKUP_CRYPT_PASSWORD:-}" ] || [ -z "${BACKUP_CRYPT_SALT:-}" ]; }; then
  echo "[backup] UPOZORNĚNÍ: chybí BACKUP_CRYPT_PASSWORD nebo BACKUP_CRYPT_SALT v .env – šifrované zálohy se nepodaří vytvořit."
fi

# Plánovač v popředí (drží kontejner naživu); úlohy se berou z /etc/crontabs/root
exec crond -f -l 8
