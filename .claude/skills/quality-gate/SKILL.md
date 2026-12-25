---
name: quality-gate
description: Použij před každým pushem a když píšeš nebo opravuješ testy – lint, typy, Vitest s coverage gate 100 %, pytest, E2E Playwright a kontrola vygenerovaných typů. Řekne, který příkaz pokryje jakou změnu a jak udržet pokrytí na 100 %.
---

# Kontroly kvality

Stejné kontroly běží v CI (`.github/workflows/tests.yml`). Lokálně je spouštěj v Dockeru přes `make`,
ať verze sedí s CI.

## Co spustit podle změny

| Změna | Příkaz |
| --- | --- |
| Cokoli ve `frontend/` | `make test-frontend` (lint, typecheck, Vitest s coverage) |
| Běží-li `make up`, rychleji | `docker compose exec -T frontend sh -c "npm run lint && npm run typecheck && npm test"` |
# >>> backend
| Cokoli v `backend/` | `make test-backend` (Ruff, format, mypy strict, pytest s coverage, test migrací, `openapi.json`) |
| Změna API (router, schémata) | `make types` a commit `backend/openapi.json` + `frontend/src/generated/api.ts` |
# <<< backend
| Schéma Directusu (`cms/directus-config/`) | `make types` (běžící `make up`), commit `frontend/src/generated/directus.ts` |
| Routování, Caddy, formuláře, CMS, seed, nasazení | navíc `make e2e` |
| Všechno najednou | `make test` a `make e2e` |

- `make e2e` postaví produkční image a pustí Playwright z hostitele: poprvé
  `cd frontend && npm ci && npx playwright install chromium`. Report: `frontend/playwright-report/`.
- V PR se E2E v CI přeskakuje, poběží až před nasazením. Lokální `make e2e` je jediná pojistka před merge.
- Kontrolu typů jako v CI spustí `sh scripts/check-types.sh` (dočasný Directus z `.env.e2e`, pak `git diff`).

## Coverage gate 100 %

Pod 100 % řádků, větví, funkcí i příkazů test selže.

- Frontend (`frontend/vitest.config.mts`, `coverage.include`): hooky `src/**/use*.ts`, `src/lib/**`,
  `src/features/**/*.ts` a **vyjmenované** komponenty s větvením (`src/components/<Název>/index.tsx`).
# >>> backend
- Backend (`backend/pyproject.toml`, `fail_under = 100`, `branch = true`): celé `app/` kromě `main.py`,
  `core/config.py`, `core/dependencies.py`.
# <<< backend
- Mimo gate: `src/generated/**`, `page.tsx`, `layout.tsx`, `route.ts`, configy – ty pokrývá E2E.

Pravidla:

1. Logiku dávej do hooku (`use*.ts`) nebo čistého modulu v `src/lib/` či `src/features/`, ne do
   `page.tsx`. Tenké vstupy (README – Architektura).
2. Nová komponenta s větvením (`if`, ternár, `&&` podle dat) → přidej ji do `coverage.include`
   ve `vitest.config.mts` a napiš `index.test.tsx` vedle ní. Nepřidávej ji tam, jen když nemá větvení.
3. Test komponenty nebo hooku potřebuje DOM: první řádek `// @vitest-environment jsdom`.
   Výchozí prostředí je `node`.
4. Mocky a env se mezi testy obnovují samy (`restoreMocks`, `unstubGlobals`, `unstubEnvs`).
5. Neobcházej gate: žádné `/* v8 ignore */`, `# pragma: no cover`, rozšíření `exclude`/`omit` ani
   snížení `thresholds`. Nepokrytá větev je buď netestovaná logika (napiš test), nebo mrtvý kód (smaž ho).
6. Testuj chování viditelné pro uživatele nebo volajícího (výstup, DOM, HTTP odpověď), ne implementační
   detaily ani to, že se funkce zavolala.
7. Neprochází-li `npm test` kvůli pokrytí, výpis `text` reporteru ukazuje soubor a čísla řádků
   (`Uncovered Line #s`); HTML report je v `frontend/coverage/`.

# >>> backend
## Migrace (backend)

`make test-backend` spustí `backend/scripts/test-migrations.sh`: `upgrade head` → `downgrade base` →
`upgrade head` → `alembic check`. Nová migrace: `make migration m="popis"`, zkontroluj vygenerovaný
soubor (autogenerate smí sahat jen na schéma `app`), doplň `downgrade()`.
# <<< backend

## E2E (Playwright)

- Testy: `frontend/e2e/tests/*.spec.ts`, příprava dat `frontend/e2e/global-setup.ts`, prostředí
  `.env.e2e` (slug pro E2E se liší od lokálního, sdílená síť ne).
- Text, který je v seedu (`cms/seed/content.mjs`), testy čtou ze seedu – změníš-li seed, uprav i testy.
- Obsah publikovaný v seedu (např. banner) se v E2E projeví na každé stránce; nový publikovaný blok
  ověř celým `make e2e`, nejen jedním specem.

## Hotovo znamená

Po poslední úpravě zeleně proběhly kontroly z tabulky pro všechny změněné části. Do zprávy uživateli
napiš, co jsi spustil a s jakým výsledkem (počet testů, pokrytí). Nespuštěné kontroly nehlas jako prošlé.
