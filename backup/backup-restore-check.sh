#!/bin/sh
# Zkušební obnova zálohy – ověří, že se dump databáze dá opravdu obnovit a že k němu v záloze
# médií existují všechny soubory, na které odkazuje.
#
#   1. stáhne z <cíl>/db dump s razítkem RESTORE_CHECK_STAMP (wrapper deploy/backup-restore-check.sh
#      předá razítko čerstvé zálohy, kterou těsně předtím udělal), bez něj nejnovější dump
#   2. obnoví ho do DOČASNÉ databáze (RESTORE_CHECK_DB, compose: <slug>_restore_check) na stejném
#      PostgreSQL – žádný další Postgres kontejner (paměť serveru); živé databáze se nedotkne
#   3. kontrola obsahu: tabulky Directusu existují a nejsou prázdné
# >>> backend
#      a app.alembic_version odpovídá head migraci aktuálního image backendu (RESTORE_CHECK_ALEMBIC_HEAD,
#      zjišťuje wrapper)
# <<< backend
#   4. kontrola souborů: každý directus_files.filename_disk je v <cíl>/media/current nebo v archivu
#      s razítkem >= razítko dumpu (= co obnoví postup v backup/README.md)
#
# Dočasná databáze se na konci vždy smaže (i při chybě nebo přerušení).
#
# Ruční spuštění (bez kontroly verze migrací) – z kořene projektu na serveru:
#   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm --no-deps -T \
#     --entrypoint backup-restore-check.sh backup
# Celá kontrola včetně čerstvé zálohy: flock /tmp/hetzner-deploy.lock sh deploy/backup-restore-check.sh
set -eu

LOG_NAME=backup-restore-check
. /usr/local/bin/backup-lib.sh

# Každá chyba i jako anotace pro GitHub Actions (backup-lib.sh vypisuje jen do logu)
fail() {
  echo "::error::$*"
  log "CHYBA: $*"
  exit 1
}

# Cíle lze přepsat (např. lokální cestou pro test) stejně jako v backup-db.sh a backup-media.sh
DB_TARGET="${DB_BACKUP_TARGET:-r2:${R2_BUCKET:-}/db}"
MEDIA_TARGET="${MEDIA_BACKUP_TARGET:-r2:${R2_BUCKET:-}/media}"
RESTORE_DB="${RESTORE_CHECK_DB:-}"
ALEMBIC_HEAD="${RESTORE_CHECK_ALEMBIC_HEAD:-}"
# Kolik chybějících souborů vypsat (celkový počet se vypíše vždy)
MAX_LISTED=50

# Chyba kontroly – anotace pro GitHub Actions; kontrola pokračuje, ať je vidět všechno najednou
problems=0
problem() {
  echo "::error::$*"
  log "CHYBA: $*"
  problems=$((problems + 1))
}

setup_r2 "$DB_TARGET"
setup_r2 "$MEDIA_TARGET"

for var in PGHOST PGUSER PGPASSWORD PGDATABASE; do
  eval "value=\${$var:-}"
  if [ -z "$value" ]; then
    fail "chybí proměnná $var (nastavuje ji compose)"
  fi
done
case "$RESTORE_DB" in
  '' | *[!a-z0-9_]*) fail "RESTORE_CHECK_DB musí být neprázdný a jen a-z, 0-9 a _ (je '$RESTORE_DB')" ;;
esac
if [ "$RESTORE_DB" = "$PGDATABASE" ]; then
  fail "dočasná databáze nesmí být živá databáze $PGDATABASE"
fi

# Dotaz vracející jednu hodnotu / řádky bez hlaviček; chyba SQL ukončí psql nenulovým kódem
sql() {
  db="$1"
  shift
  psql -X -q -t -A -v ON_ERROR_STOP=1 -d "$db" -c "$*"
}

# Bez hlášek typu NOTICE (např. „database … does not exist, skipping“ u dropdb --if-exists)
export PGOPTIONS="-c client_min_messages=warning"

WORK_DIR="$(mktemp -d)"
cleanup() {
  status=$?
  rm -rf "$WORK_DIR"
  if dropdb --if-exists --force "$RESTORE_DB"; then
    log "Dočasná databáze $RESTORE_DB smazána."
  else
    echo "::error::Dočasnou databázi $RESTORE_DB se nepodařilo smazat – smažte ji ručně (dropdb --force $RESTORE_DB)."
    status=1
  fi
  exit "$status"
}
trap cleanup EXIT
# Ctrl+C / ukončení kontejneru: úklid proběhne přes EXIT
trap 'exit 130' INT TERM

# --- 1. Dump -----------------------------------------------------------------------------------
dump_list="$(rclone lsf --files-only "$DB_TARGET")" || fail "nelze vypsat zálohy v $DB_TARGET"
if [ -n "${RESTORE_CHECK_STAMP:-}" ]; then
  # Název dumpu skládá backup-db.sh jako <razítko>.dump
  dump_name="$RESTORE_CHECK_STAMP.dump"
  if ! printf '%s\n' "$dump_list" | grep -Fqx "$dump_name"; then
    fail "v $DB_TARGET chybí dump $dump_name (záloha s tímto razítkem neproběhla)"
  fi
else
  dump_name="$(printf '%s\n' "$dump_list" \
    | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{2}-[0-9]{2}-[0-9]{2}\.dump$' | sort | tail -n 1)" || true
  if [ -z "$dump_name" ]; then
    fail "v $DB_TARGET není žádná záloha databáze"
  fi
fi
DUMP_STAMP="${dump_name%.dump}"
case "$DUMP_STAMP" in
  [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]_[0-9][0-9]-[0-9][0-9]-[0-9][0-9]) ;;
  *) fail "razítko dumpu musí být ve tvaru RRRR-MM-DD_HH-MM-SS (je '$DUMP_STAMP')" ;;
esac
DUMP="$WORK_DIR/$dump_name"

log "Stahuji dump $DB_TARGET/$dump_name"
rclone copyto "$DB_TARGET/$dump_name" "$DUMP" --log-level NOTICE || fail "stažení dumpu $dump_name selhalo"
log "Staženo ($(du -h "$DUMP" | cut -f1))."

# --- 2. Obnova do dočasné databáze -------------------------------------------------------------
# Zbytek po předchozím přerušeném běhu se nejdřív smaže
dropdb --if-exists --force "$RESTORE_DB" || fail "nelze smazat starou dočasnou databázi $RESTORE_DB"
createdb "$RESTORE_DB" || fail "nelze vytvořit dočasnou databázi $RESTORE_DB"
log "Obnovuji dump do dočasné databáze $RESTORE_DB (živá databáze $PGDATABASE se nemění)."
# --no-owner: objekty v dočasné DB patří superuserovi (role app/directus k ní nemají přístup)
if ! pg_restore --no-owner --no-acl --exit-on-error -d "$RESTORE_DB" "$DUMP"; then
  fail "dump $dump_name nejde obnovit (pg_restore selhal, výpis výše) – záloha je nepoužitelná"
fi
log "Dump obnoven."

# --- 3. Obsah databáze -------------------------------------------------------------------------
table_exists() {
  [ "$(sql "$1" "SELECT to_regclass('$2') IS NOT NULL")" = "t" ]
}

summary="$WORK_DIR/summary.txt"
# Záhlaví napevno – printf zarovnává po bajtech a diakritika by tabulku rozhodila
echo "  tabulka                          v záloze    živá DB" > "$summary"
# Tabulky, které musí v obnovené DB být a nesmí být prázdné (migrace Directusu a FastAPI, admin)
tables="public.directus_migrations public.directus_users public.directus_files"
# >>> backend
tables="app.alembic_version $tables"
# <<< backend
for table in $tables; do
  if ! table_exists "$RESTORE_DB" "$table"; then
    problem "v obnovené databázi chybí tabulka $table"
    continue
  fi
  restored="$(sql "$RESTORE_DB" "SELECT count(*) FROM $table")"
  live="-"
  if table_exists "$PGDATABASE" "$table"; then
    live="$(sql "$PGDATABASE" "SELECT count(*) FROM $table")"
  fi
  printf '  %-32s %10s %10s\n' "$table" "$restored" "$live" >> "$summary"
  case "$table" in
    # Soubory smějí být 0 (web bez obrázků), ostatní ne
    public.directus_files) ;;
    *) [ "$restored" -gt 0 ] || problem "tabulka $table je v obnovené databázi prázdná" ;;
  esac
done
# >>> backend

if table_exists "$RESTORE_DB" app.alembic_version; then
  restored_head="$(sql "$RESTORE_DB" "SELECT string_agg(version_num, ' ' ORDER BY version_num) FROM app.alembic_version")"
  if [ -z "$ALEMBIC_HEAD" ]; then
    log "Verze migrací v záloze: $restored_head (RESTORE_CHECK_ALEMBIC_HEAD nezadán – neporovnávám s kódem)."
  elif [ "$restored_head" != "$ALEMBIC_HEAD" ]; then
    problem "migrace v záloze ($restored_head) neodpovídají head migraci backendu ($ALEMBIC_HEAD) – po obnově by backend neodpovídal schématu"
  else
    log "Migrace v záloze odpovídají head migraci backendu ($ALEMBIC_HEAD)."
  fi
fi
# <<< backend

# --- 4. Soubory v záloze médií -----------------------------------------------------------------
referenced="$WORK_DIR/referenced.txt"
: > "$referenced"
if table_exists "$RESTORE_DB" public.directus_files; then
  sql "$RESTORE_DB" "SELECT filename_disk FROM public.directus_files
    WHERE filename_disk IS NOT NULL AND filename_disk <> ''" > "$referenced" \
    || fail "nelze načíst directus_files.filename_disk"
fi
sort -u -o "$referenced" "$referenced"

# Výpis všech souborů pod $1 do souboru $2 (cesty relativně k $1). Chybějící složka (rclone kód 3,
# např. zatím žádný archiv) = prázdný výpis; jiná chyba (přístup do R2) kontrolu ukončí.
list_files() {
  rc=0
  rclone lsf -R --files-only --fast-list "$1" > "$2" 2> "$WORK_DIR/lsf.err" || rc=$?
  if [ "$rc" -ne 0 ] && [ "$rc" -ne 3 ]; then
    cat "$WORK_DIR/lsf.err" >&2
    fail "nelze vypsat $1"
  fi
}

# Soubory dostupné v záloze: current/ + archivy s razítkem >= dump (soubor smazaný po dumpu je
# v archivu toho dne nebo pozdějším – stejný výběr dělá postup obnovy v backup/README.md)
available="$WORK_DIR/available.txt"
list_files "$MEDIA_TARGET/current" "$available"
archive_list="$WORK_DIR/archive.txt"
list_files "$MEDIA_TARGET/archive" "$archive_list"
# NF > 1: jen soubory uvnitř archivu; prázdný řádek by v grep -f níže „odpovídal“ všemu
awk -F/ -v stamp="$DUMP_STAMP" 'NF > 1 && $1 >= stamp { sub(/^[^\/]*\//, ""); print }' "$archive_list" >> "$available"
sort -u "$available" | grep -v '^$' > "$available.sorted" || true
mv "$available.sorted" "$available"

missing="$WORK_DIR/missing.txt"
if [ -s "$available" ]; then
  grep -Fxv -f "$available" "$referenced" > "$missing" || true
else
  cp "$referenced" "$missing"
fi
referenced_count="$(wc -l < "$referenced" | tr -d ' ')"
missing_count="$(wc -l < "$missing" | tr -d ' ')"
if [ "$missing_count" -gt 0 ]; then
  problem "v záloze médií chybí $missing_count z $referenced_count souborů, na které odkazuje dump $dump_name"
  log "Chybějící soubory (nejvýš $MAX_LISTED):"
  head -n "$MAX_LISTED" "$missing" | sed 's/^/    /'
fi

# --- Souhrn ------------------------------------------------------------------------------------
log "Souhrn zkušební obnovy dumpu $dump_name:"
cat "$summary"
echo "  soubory: odkazů v DB $referenced_count, chybí $missing_count (current/ + archive/ od $DUMP_STAMP)"

if [ "$problems" -gt 0 ]; then
  log "CHYBA: zkušební obnova odhalila $problems problém(y), viz ::error:: výše."
  exit 1
fi
log "OK: dump $dump_name jde obnovit a všechny soubory, na které odkazuje, jsou v záloze médií."
