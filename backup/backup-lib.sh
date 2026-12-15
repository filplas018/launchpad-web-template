#!/bin/sh
# Společné funkce zálohovacích skriptů – načítá se přes ". backup-lib.sh".
# Před načtením nastavte LOG_NAME (prefix řádků v logu).

# Proměnné kontejneru uložené entrypointem – cron je úlohám nepředává
if [ -f /etc/backup.env ]; then
  . /etc/backup.env
fi

# Jak dlouho (dny) uchovávat dumpy databáze i archiv změněných/smazaných souborů z media.
# Obojí má stejnou dobu záměrně: ke každému uchovanému dumpu musí existovat i soubory,
# na které odkazuje (viz backup-all.sh).
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
# Společné časové razítko jednoho běhu (backup-all.sh ho předává DB i media záloze)
STAMP="${BACKUP_STAMP:-$(date +%Y-%m-%d_%H-%M-%S)}"

# rclone se nastavuje jen z proměnných prostředí – konfigurační soubor se nepoužívá
# (pod cronem navíc není HOME, rclone by jinak do logu hlásil chybu)
export RCLONE_CONFIG=/dev/null

log() {
  echo "[${LOG_NAME:-backup}] $(date '+%Y-%m-%d %H:%M:%S') $*"
}

fail() {
  log "CHYBA: $*"
  exit 1
}

case "$RETENTION_DAYS" in
  '' | *[!0-9]* | 0) fail "BACKUP_RETENTION_DAYS musí být celé číslo alespoň 1 (je '$RETENTION_DAYS')" ;;
esac

# Nastaví rclone remote "r2" z proměnných R2_* (jen když cíl leží v R2)
setup_r2() {
  case "$1" in
    r2:*)
      for var in R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; do
        eval "value=\${$var:-}"
        if [ -z "$value" ]; then
          fail "chybí proměnná $var (doplňte ji do .env)"
        fi
      done
      export RCLONE_CONFIG_R2_TYPE=s3
      export RCLONE_CONFIG_R2_PROVIDER=Cloudflare
      export RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID"
      export RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
      export RCLONE_CONFIG_R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
      # API token pro R2 obvykle nemá právo zakládat buckety – bucket se nekontroluje/nezakládá
      export RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
      ;;
  esac
}

# Nastaví remote pro cíl zálohy. Cíl "enc:…" je šifrovaný remote (rclone crypt) nad
# BACKUP_CRYPT_BASE, výchozí r2:<bucket>/enc – šifruje obsah i názvy souborů a složek.
# Klíče BACKUP_CRYPT_PASSWORD a BACKUP_CRYPT_SALT; bez nich zálohy nejdou přečíst ani obnovit.
# Rclone chce klíče „obscured“ – převádí se tady, v .env jsou v čitelné podobě.
setup_target() {
  case "$1" in
    enc:*)
      for var in BACKUP_CRYPT_PASSWORD BACKUP_CRYPT_SALT; do
        eval "value=\${$var:-}"
        if [ -z "$value" ]; then
          fail "chybí proměnná $var (klíč šifrování záloh, doplňte ji do .env)"
        fi
      done
      crypt_base="${BACKUP_CRYPT_BASE:-r2:${R2_BUCKET:-}/enc}"
      setup_r2 "$crypt_base"
      export RCLONE_CONFIG_ENC_TYPE=crypt
      export RCLONE_CONFIG_ENC_REMOTE="$crypt_base"
      # Klíč přes stdin, ne jako argument (ten je vidět v seznamu procesů)
      RCLONE_CONFIG_ENC_PASSWORD="$(printf '%s' "$BACKUP_CRYPT_PASSWORD" | rclone obscure -)" \
        || fail "nelze připravit klíč BACKUP_CRYPT_PASSWORD"
      RCLONE_CONFIG_ENC_PASSWORD2="$(printf '%s' "$BACKUP_CRYPT_SALT" | rclone obscure -)" \
        || fail "nelze připravit klíč BACKUP_CRYPT_SALT"
      export RCLONE_CONFIG_ENC_PASSWORD RCLONE_CONFIG_ENC_PASSWORD2
      ;;
    *)
      setup_r2 "$1"
      ;;
  esac
}

# Zabrání souběhu dvou stejných záloh (např. ruční spuštění během naplánované)
acquire_lock() {
  exec 9>"/tmp/$1.lock"
  if ! flock -n 9; then
    log "Záloha už běží, přeskakuji."
    exit 0
  fi
}

# Razítko, se kterým se porovnávají názvy záloh – starší se mažou. Porovnává se podle data
# v názvu, ne podle stáří souborů (archivovaný soubor může mít starý čas úpravy).
retention_cutoff() {
  date -d "@$(( $(date +%s) - RETENTION_DAYS * 86400 ))" +%Y-%m-%d_%H-%M-%S
}
