# Directus s rozšířením directus-extension-sync a CLI directus-sync (stav Directusu v gitu, README kap. 5).
# Image obsahuje i stav z cms/directus-config – deploy ho aplikuje příkazem
#   docker compose exec -T directus directus-sync push
# takže na server se cms/ nekopíruje. Stejně tak výchozí obsah webu (cms/seed → node /directus/seed/seed.mjs).
# Lokálně se directus-config i seed bind-mountují (make cms-pull, make cms-seed).
#
# Directus 11: directus-sync 3.5 ještě nepodporuje Directus 12 (diff schématu kontroluje verzi).
FROM directus/directus:11.17.4

USER root
# Rozšíření (API endpointy pro mapování SyncID) a CLI ve stejné verzi; CLI mimo /directus,
# aby nekolidovalo se závislostmi Directusu
COPY --chown=node:node extensions/package.json extensions/package-lock.json /directus/extensions-src/
COPY --chown=node:node cli/package.json cli/package-lock.json /opt/directus-sync/
RUN cd /directus/extensions-src \
 && npm ci --omit=dev --no-audit --no-fund \
 && mkdir -p /directus/extensions \
 && mv node_modules/directus-extension-sync /directus/extensions/ \
 && cd / && rm -rf /directus/extensions-src \
 && cd /opt/directus-sync && npm ci --omit=dev --no-audit --no-fund \
 && printf '#!/bin/sh\ncd /directus/sync && exec node /opt/directus-sync/node_modules/directus-sync/bin/index.js "$@"\n' \
      > /usr/local/bin/directus-sync \
 && chmod +x /usr/local/bin/directus-sync \
 && chown -R node:node /directus/extensions

COPY --chown=node:node directus-sync.config.cjs /directus/sync/
COPY --chown=node:node directus-config /directus/sync/directus-config
# Výchozí obsah a fotky pro prázdný Directus (make cms-seed, deploy.sh) – zapíše se jen jednou
COPY --chown=node:node seed /directus/seed
# Uživatel „Web – čtení“ s tokenem DIRECTUS_READ_TOKEN (make cms-push, deploy.sh – po každém pushi)
COPY --chown=node:node access /directus/access

USER node
