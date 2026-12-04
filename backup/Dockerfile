# Zálohování do Cloudflare R2 – plánovač (crond) spouští úlohy podle souboru crontab.
# Denně databáze (backup-db.sh) a média Directusu (backup-media.sh), obojí přes backup-all.sh.
# Týdně zkušební obnova (backup-restore-check.sh, spouští ji GitHub Actions přes
# deploy/backup-restore-check.sh). Skripty převzaté z 2026_vrttech/infrastructure/backup/.
#
# Základem je stejný image jako databáze, takže pg_dump má shodnou verzi s Postgresem.
# rclone slouží k nahrávání do R2 (S3 kompatibilní úložiště).
FROM postgres:18.7-alpine

RUN apk add --no-cache rclone tzdata

ENV TZ=Europe/Prague

WORKDIR /backup

COPY crontab /etc/crontabs/root
COPY entrypoint.sh /usr/local/bin/backup-entrypoint.sh
COPY backup-lib.sh backup-all.sh backup-db.sh backup-media.sh backup-check.sh backup-restore-check.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/backup-entrypoint.sh /usr/local/bin/backup-*.sh

# Přepisuje entrypoint postgres image – tady se databáze nespouští
ENTRYPOINT ["backup-entrypoint.sh"]
CMD []
