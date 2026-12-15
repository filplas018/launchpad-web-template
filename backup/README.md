# Zálohy do Cloudflare R2

Kontejner `<slug>_backup` (crond, `TZ=Europe/Prague`) každý den ve 4:00 spustí `backup-all.sh`
(hodina je v `crontab`, weby na sdíleném serveru zálohují v různé hodiny):

1. **databáze** – `backup-db.sh`: `pg_dump --format=custom` celé databáze (schémata `public` i `app`),
   ověření `pg_restore --list`, nahrání do `db/<razítko>.dump`
2. **média** – `backup-media.sh`: `rclone sync` volume `<slug>_uploads` do `media/current/`,
   změněné/smazané soubory do `media/archive/<razítko>/`
3. dumpy i archivy starší než `BACKUP_RETENTION_DAYS` (výchozí 30) se mažou

Výstup: `docker logs <slug>_backup`. Skripty jsou převzaté z `2026_vrttech/infrastructure/backup/`.

Všechno se ukládá **šifrovaně** přes rclone crypt (remote `enc:` nad `<R2_BUCKET>/enc/`,
`setup_target` v `backup-lib.sh`): obsah souborů i názvy souborů a složek. Dump obsahuje osobní
údaje a statické tokeny Directusu – kdo získá token k bucketu nebo účet Cloudflare, bez klíčů
`BACKUP_CRYPT_PASSWORD` a `BACKUP_CRYPT_SALT` nic nepřečte. Struktura uvnitř `enc:` (v R2 jsou
jen zašifrované názvy pod `enc/`):

```
enc:
├── db/
│   └── 2026-09-27_03-00-00.dump
└── media/
    ├── current/                     ← aktuální kopie uploads (directus_files.filename_disk)
    ├── archive/2026-09-27_03-00-00/ ← co se od předchozí zálohy změnilo nebo smazalo
    └── last-sync.txt                ← razítko poslední úspěšné synchronizace (backup-check.sh)
```

> **Klíče patří i mimo server.** `BACKUP_CRYPT_PASSWORD` a `BACKUP_CRYPT_SALT` ulož do správce
> hesel hned při zakládání webu. Server je má jen v `.env` – když o server i secret `PRODUCTION_ENV`
> přijdeš a klíče nikde jinde nebudou, **zálohy už nikdo nerozšifruje**. Klíče se nedají změnit
> bez nové zálohy pod novými klíči (staré zálohy zůstanou čitelné jen starými).

## Proměnné (.env / secret PRODUCTION_ENV)

| Proměnná | |
|---|---|
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | bucket jen pro tento projekt, API token „Object Read & Write“ omezený na něj |
| `BACKUP_CRYPT_PASSWORD`, `BACKUP_CRYPT_SALT` | klíče šifrování, povinné s R2 (`deploy.sh` bez nich nenasadí); každý web vlastní, `openssl rand -base64 32`, kopie ve správci hesel |
| `BACKUP_RETENTION_DAYS` | volitelné, výchozí 30 |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | superuser – compose z nich nastaví `PG*` |

Ruční záloha: `docker exec <slug>_backup backup-all.sh` (nebo jen `backup-db.sh` / `backup-media.sh`).
Lokální zkouška bez R2: `BACKUP_CRYPT_BASE` přesměruje šifrovaný remote do složky (s klíči v `.env`):
`docker compose run --rm --no-deps -v ~/zaloha:/target -e BACKUP_CRYPT_BASE=/target --entrypoint backup-all.sh backup`.
`DB_BACKUP_TARGET` a `MEDIA_BACKUP_TARGET` (např. `/target/db`) přepíšou cíl úplně – bez šifrování.

## Hlídání (GitHub Actions)

Selhání = červený běh workflow a e-mail od GitHubu (ne přes Brevo – posílal by ho tentýž systém).

- **Nasazení** (`deploy/deploy.sh`): před migracemi záloha v jednorázovém kontejneru (selže-li,
  nasazení se přeruší), po nasazení `backup-check.sh` ověří zápis do R2.
- **Denně** (`backup-check.yml`, 3:30 UTC): `backup-check.sh 26` – poslední dump i synchronizace
  médií nesmí být starší než 26 h.
- **Týdně** (`backup-restore-check.yml`, neděle 3:45 UTC) pod zámkem `/tmp/forpsi-deploy.lock`:
  `deploy/backup-restore-check.sh` zjistí head migraci z image backendu, udělá čerstvou zálohu,
  obnoví ji do dočasné databáze `<slug>_restore_check` v běžícím Postgresu a zkontroluje:
  `app.alembic_version` = head migrace, tabulky Directusu (`directus_migrations`, `directus_users`,
  `directus_files`) existují, každý `directus_files.filename_disk` je v `media/current/` nebo v archivu
  s razítkem ≥ dump. Dočasná databáze se vždy smaže.

## Obnova

Databáze a média patří k sobě – obnovuje se vždy **dump k datu X + média ve stavu k datu X**.
Na serveru z `/home/deployer/<slug>`; nejdřív zastavit aplikace, ať do DB nic nezapisuje, a otevřít
shell v jednorázovém kontejneru se zapisovatelným volume médií:

```sh
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$COMPOSE stop frontend backend directus backup   # projekt bez backendu: bez „backend“
$COMPOSE run --rm --no-deps -v <slug>_uploads:/restore/media --entrypoint sh backup

# uvnitř kontejneru:
. backup-lib.sh && setup_target enc:     # klíče BACKUP_CRYPT_* z .env
rclone lsf enc:db                        # vybrat dump, např. 2026-09-27_03-00-00.dump
STAMP=2026-09-27_03-00-00
```

**Databáze** – smaže současnou DB a nahradí ji dumpem. Role `directus` (a s backendem `app`) existují
(init skripty), vlastnictví objektů a práva ke schématům jsou v dumpu; práva k databázi samotné se po
`createdb` nastaví znovu stejně jako v `postgres/init/` (projekt bez backendu: jen `TO directus`):

```sh
rclone copyto "enc:db/$STAMP.dump" /tmp/restore.dump
dropdb --force "$PGDATABASE" && createdb "$PGDATABASE"
psql -v ON_ERROR_STOP=1 -c "REVOKE ALL ON DATABASE \"$PGDATABASE\" FROM PUBLIC" \
  -c "GRANT CONNECT, TEMPORARY ON DATABASE \"$PGDATABASE\" TO app, directus"
pg_restore --exit-on-error -d "$PGDATABASE" /tmp/restore.dump
```

**Média** – aktuální kopie + soubory smazané nebo nahrazené až po datu X (archivy s razítkem ≥ X):

```sh
rclone sync enc:media/current /restore/media
rclone lsf --dirs-only enc:media/archive | while read -r dir; do
  [ "${dir%/}" \< "$STAMP" ] || rclone copy "enc:media/archive/$dir" /restore/media
done
```

Archivy se kopírují od nejstaršího po nejnovější s přepisem – soubor nahrazený po datu X tak
skončí ve verzi z prvního archivu po X, tj. ve stavu k datu X. Pak `exit` a
`$COMPOSE up -d --wait`.

### Rozšifrování mimo server

Když server neexistuje, stačí kdekoli `rclone`, token k bucketu a oba klíče ze správce hesel
(hodnoty ve stejné podobě jako v `.env`):

```sh
export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare \
  RCLONE_CONFIG_R2_ACCESS_KEY_ID=… RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=… \
  RCLONE_CONFIG_R2_ENDPOINT=https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com
export RCLONE_CONFIG_ENC_TYPE=crypt RCLONE_CONFIG_ENC_REMOTE=r2:<R2_BUCKET>/enc
read -r p && export RCLONE_CONFIG_ENC_PASSWORD="$(printf '%s' "$p" | rclone obscure -)"   # BACKUP_CRYPT_PASSWORD
read -r s && export RCLONE_CONFIG_ENC_PASSWORD2="$(printf '%s' "$s" | rclone obscure -)"  # BACKUP_CRYPT_SALT
rclone lsf enc:db && rclone copy enc:db/<razítko>.dump . && rclone copy enc:media/current ./media
```
