---
name: pr-workflow
description: Použij, když máš změnu commitnout, pushnout, otevřít nebo zmergovat pull request, hlídat CI kontroly nebo řešit, co se stane po merge do main (nasazení). Popisuje větve, commity, povinné kontroly a merge v projektech ze šablony Launchpad.
---

# Pull request a merge

Merge do `main` = **nasazení na produkci** (`deploy.yml` na push do `main`), jakmile má repo proměnnou
`PROJECT_SLUG`. Bez ní poběží jen testy. Ověř: `gh variable list` (chybí-li `PROJECT_SLUG`, nic se
nenasadí).

## 1. Větev

- Nikdy necommituj rovnou do `main`. Ruleset nemá výjimku ani pro admina: bez zelených povinných kontrol nejde zmergovat nic.
- Název `<typ>/<krátký-popis-česky>`: `feat/…`, `fix/…`, `ci/…`, `docs/…`, `chore/…`
  (např. `feat/sifrovane-zalohy`, `fix/directus-email`, `ci/nasazeni-po-dependabotu`).
- Před začátkem: `git switch main && git pull --ff-only && git switch -c <větev>`.

## 2. Commity

- Předmět anglicky, rozkazovací způsob, bez tečky, do ~72 znaků: `Encrypt backups in R2 with rclone crypt`.
- Tělo: odrážky `- `, proč a co se změnilo, ne výpis souborů. Odkaz na issue `Fixes #7`.
- Jeden commit = jedna logická změna. Vygenerované soubory (`frontend/src/generated/`,
  `cms/directus-config/`) patří do stejného commitu jako změna, která je vyvolala.
# >>> backend
- Totéž `backend/openapi.json` a nová migrace v `backend/alembic/versions/`.
# <<< backend
- Nikdy necommituj `.env`, `.env.prod` ani jiné `.env*` kromě `.env.example` a `.env.e2e`
  (`.gitignore`). Před commitem `git status` – žádné klíče, dumpy, `playwright-report/`, `coverage/`.

## 3. Před pushem

Spusť kontroly podle skillu `quality-gate` (aspoň to, co pokrývá změnu). Červené CI na PR není místo,
kde se zjišťuje, že lint padá.

## 4. Pull request

```sh
git push -u origin HEAD
gh pr create --base main --title "<česky, co PR přináší>" --body "<česky: co a proč, jak ověřeno>"
gh pr checks --watch            # počká na všechny kontroly
```

- Titulek a popis PR česky (historie repa), commity anglicky.
- Povinné kontroly (ruleset „Main rules“, joby z `.github/workflows/tests.yml`):
# >>> backend
  - `Backend (Ruff, mypy, pytest s coverage, migrace)`
# <<< backend
  - `Frontend (ESLint, tsc, Vitest s coverage, build)`
  - `Vygenerované typy aktuální`
  - `E2E (Playwright za Caddy)` – **v PR se přeskočí** (přeskočený job kontrolu splní). Mění-li PR
    routování, Caddy, CMS, formuláře nebo nasazení, spusť E2E lokálně (`make e2e`) nebo ručně na
    větvi: `gh workflow run tests.yml --ref <větev>` (Actions → Testy → Run workflow).
# >>> template
  - V repu šablony navíc `Šablona – projekt bez backendu` (`make init BACKEND=no` + frontend a E2E).
# <<< template
- Seznam povinných kontrol přepočítá `make github-settings` z názvů jobů v `tests.yml`. Přejmenuješ-li
  job, spusť ho znovu, jinak PR čeká na kontrolu, která už neexistuje.

## 5. Konflikty s main

```sh
git fetch origin && git merge origin/main     # merge, ne rebase – větev už je na GitHubu
```

- Lockfile v konfliktu: vezmi verzi z `main` (`git checkout --theirs <lock>`) a přegeneruj ho nad
  vyřešeným `package.json` (viz skill `dependabot-updates`). Lockfile nikdy neslučuj ručně.
- Po vyřešení znovu kontroly z `quality-gate`, pak `git commit --no-edit` a push.

## 6. Merge

- Metoda: **merge commit** (`Merge pull request #N from …`), ne squash ani rebase:
  `gh pr merge <N> --merge --delete-branch`.
- Merguj jen se zelenými povinnými kontrolami. `--admin` nefunguje – ruleset nemá výjimky. Když CI objektivně nemůže běžet, rozhoduje uživatel: ruleset se vědomě dočasně vypne a hned zapne (komentář ve `scripts/github-settings.sh`). Sám ho nevypínej.
- Po merge sleduj nasazení: `gh run list --branch main -L 3` a `gh run watch <id> --exit-status`.
  Deploy znovu pustí testy včetně E2E nad mergnutým commitem; červený deploy = produkce zůstala na
  předchozí verzi, oprav to dalším PR.
- Rollback: `gh workflow run deploy.yml --ref main -f ref=<starší-sha>`. Migrace se nevracejí
  (README kap. 6, `backup/README.md`).
- Úklid lokálně: `git switch main && git pull --ff-only && git branch -d <větev>`.

## Co nedělat

- `git push --force` na `main` (ruleset to zakazuje) ani na cizí větev. Na vlastní větvi jen
  `--force-with-lease`, a jen dokud PR nikdo nereviewuje.
- Nemerguj, když uživatel řekl, že se nemá nasazovat, a repo má `PROJECT_SLUG` – merge je nasazení.
