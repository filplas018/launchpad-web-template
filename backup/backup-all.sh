#!/bin/sh
# Denní záloha (spouští cron): nejdřív databáze, hned potom média Directusu (volume uploads).
#
# Proč v tomto pořadí: databáze drží názvy souborů (directus_files.filename_disk). Když se média
# zálohují až po dumpu, je v záloze každý soubor, na který dump odkazuje – buď v current/, nebo
# (pokud byl mezitím smazán nebo nahrazen) v archive/. Soubor nahraný po dumpu je v záloze navíc
# a po obnově jen nikde nefiguruje, což nevadí.
#
# Obě zálohy dostanou stejné razítko (db/<razítko>.dump a media/archive/<razítko>/). Razítko lze
# předat v BACKUP_STAMP (zkušební obnova si tak ví, který dump obnovit); jinak je to aktuální čas.
# Když jedna selže, druhá se přesto provede; skript pak skončí chybou.
#
# Ruční spuštění: docker exec <slug>_backup backup-all.sh
set -u

BACKUP_STAMP="${BACKUP_STAMP:-$(date +%Y-%m-%d_%H-%M-%S)}"
export BACKUP_STAMP

status=0
backup-db.sh || status=1
backup-media.sh || status=1

if [ "$status" -ne 0 ]; then
  echo "[backup] $(date '+%Y-%m-%d %H:%M:%S') CHYBA: záloha $BACKUP_STAMP neproběhla celá, viz výpis výše."
fi
exit "$status"
