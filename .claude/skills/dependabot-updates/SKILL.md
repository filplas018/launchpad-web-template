---
name: dependabot-updates
description: Použij, když řešíš pull request od Dependabota (review velké verze, aktualizace GitHub Actions, padající CI), konflikty mezi Dependabot PR a vlastní větví, nebo přegenerování lockfilu po merge.
---

# Aktualizace závislostí (Dependabot)

Konfigurace: `.github/dependabot.yml` (jednou měsíčně, skupiny za ekosystém), auto-merge:
`.github/workflows/dependabot-auto-merge.yml`.

## Co se mergne samo a co čeká na review

| Aktualizace | Chování |
| --- | --- |
| minor/patch npm, Docker, Compose | `gh pr merge --auto --merge` po zelených povinných kontrolách |
# >>> backend
| minor/patch uv (`backend/uv.lock`, `lockfile-only`) | auto-merge jako výše |
# <<< backend
| major verze čehokoli | čeká na ruční review |
| všechny GitHub Actions | čeká na review – akce dostávají SSH klíč serveru a zápis do GHCR |
| bezpečnostní opravy | chodí hned (zapnuté `make github-settings`), jinak stejně podle typu |

Auto-merge přes `GITHUB_TOKEN` nespustí push workflow, proto job po merge spustí `deploy.yml` přes
`workflow_dispatch` (jen s `PROJECT_SLUG`). Selžou-li povinné kontroly nebo se PR do 40 minut
nezmerguje, nic se nenasadí a PR zůstane otevřený.

## Review PR, který čeká

1. `gh pr view <N>` a `gh pr diff <N>` – co se mění, které balíčky, release notes (odkazy v popisu PR).
2. Major verze: hledej breaking changes, které se tě týkají (`rg` použití API v kódu). Spusť
   `make test` a `make e2e` na větvi PR:
   `gh pr checkout <N> && make test-frontend && make e2e`.
3. GitHub Actions: akce jsou připnuté na SHA s komentářem verze. Ověř, že nový SHA odpovídá tagu
   v oficiálním repu akce (`gh api repos/<owner>/<akce>/git/ref/tags/<verze>`), a projdi changelog.
   Zvlášť pečlivě `appleboy/*`, `docker/*`, `actions/checkout` – běží se secrets.
4. Výjimky v `ignore:` mají komentář s důvodem (TypeScript 7, ESLint 10, `@types/node` major,
   Node/Postgres/Directus major…). Když důvod pominul, smaž výjimku v samostatném PR.
5. Merge: `gh pr merge <N> --merge`. Merge do `main` = nasazení (skill `pr-workflow`).

## Padající CI v Dependabot PR

- Neopravuj kód přímo na větvi `dependabot/…` (Dependabot ji při rebase přepíše). Oprav v
  samostatném PR, pak v Dependabot PR napiš komentář `@dependabot rebase`.
- `vitest` a `@vitest/*` musí mít stejnou verzi – proto mají vlastní skupinu. ERESOLVE v `npm ci`
  znamená rozdělené verze; uprav skupiny v `dependabot.yml`, ne lockfile ručně.

## Konflikt Dependabot změn s tvou větví

Typicky `package.json`, `package-lock.json`, compose soubory.

```sh
git fetch origin && git merge origin/main
# package.json: verze z main + tvoje změny (nové balíčky, přejmenování) – ručně
git checkout --theirs frontend/package-lock.json      # lockfile vždy z main, nikdy ručně slučovat
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/frontend:/app" -w /app -e HOME=/tmp \
  node:24.22.3-alpine npm install --package-lock-only --ignore-scripts --no-audit --no-fund
git add frontend/package.json frontend/package-lock.json
```

- Verzi Node v příkazu ber z `frontend/Dockerfile` (stejná jako v CI). Lockfile generovaný jinou verzí
  npm dělá zbytečné diffy.
- Compose a Dockerfile: vezmi novější image z `main`, zachovej vlastní změny.
- Po vyřešení: `make test-frontend` (image se postaví znovu s novými závislostmi) a `make e2e`;
  host potřebuje `cd frontend && npm ci`. Pak `git commit --no-edit`.

## Nový projekt ze šablony

Hned po „Use this template“ má nové repo `dependabot.yml` šablony s oběma variantami. Dependabot (a
auto-merge) tak může do `main` dostat aktualizace souborů, které `make init` smaže (backend,
`docker-compose.test.yml`, Redis). Proto:

1. `make init BACKEND=…` commitni a dostaň do `main` co nejdřív, před prací na webu.
2. Dependabot PR otevřené před initem, které se týkají smazaných souborů, zavři.
3. Merge `main` do větve s initem: konflikt `DU` (smazáno u nás, změněno v main) vyřeš `git rm <soubor>`,
   bloky druhé varianty, které merge vrátil (např. `redis` v `docker-compose.yml`), vyhoď a ve variantě
   bez backendu nesmí v `package.json` ani lockfilu zůstat `openapi-typescript`.
