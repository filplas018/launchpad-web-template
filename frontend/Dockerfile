# syntax=docker/dockerfile:1
#
# Targety:
#   dev    – `next dev` s hot reloadem (lokálně se ./frontend bind-mountuje do /app,
#            node_modules a .next zůstávají v kontejneru)
#   runner – produkce: standalone výstup, non-root, poslední stage = výchozí target
#
# Build nepotřebuje žádné proměnné prostředí ani běžící Directus/backend – konfigurace
# (SITE_URL, SITE_ENV, DIRECTUS_*, SENTRY_DSN, GTM_ID …) se čte a validuje až za běhu.

ARG NODE_VERSION=24.22.3

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS dev
# Uživatel node (uid 1000) – soubory vytvořené v bind mountu patří uživateli hostitele
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node . .
# .next existuje už v image, aby ho anonymní volume převzal s vlastníkem node
RUN mkdir -p .next && chown node:node /app /app/.next
USER node
EXPOSE 3000
CMD ["npx", "next", "dev", "--hostname", "0.0.0.0", "--port", "3000"]

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# .next/cache (datová cache fetchů z Directusu) musí být zapisovatelná pro uživatele node
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
