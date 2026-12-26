---
name: repo-bootstrap
description: Použij, když zakládáš nový klientský web ze šablony Launchpad nebo kontroluješ, že je nové repo správně nastavené – make init, .env, nastavení GitHubu (ruleset, auto-merge, environment production), secrets a proměnné pro nasazení, napojení na proxy.
---

# Nový web ze šablony

Podrobný postup je v README kap. 8. Tady je pořadí, kontroly a místa, kde se dělají chyby.

## 1. Repo a init

```sh
gh repo create <owner>/<repo> --template filplas018/launchpad-web-template --private --clone
cd <repo>
make init BACKEND=no          # nebo BACKEND=yes (formuláře ukládá FastAPI backend)
git status && git diff --stat  # skript smaže soubory druhé varianty a sám sebe
```

- Init commitni a dostaň do `main` hned (skill `dependabot-updates` – Dependabot PR před initem).
- Přejmenování projektu: `PROJECT_SLUG` (`[a-z0-9]`), název v `frontend/package.json`, slug v `.env.e2e`
  (liší se od lokálního), `DB_HOST_PORT` unikátní na serveru, hodina zálohy v `backup/crontab`
  a odpovídající cron v `.github/workflows/backup-check.yml` (jiná hodina než ostatní weby na serveru).

## 2. `.env`

- `cp .env.example .env`, hesla a tokeny generuj (`openssl rand -base64 32`), nikdy je nevymýšlej.
- `.env*` je v `.gitignore` kromě `.env.example` a `.env.e2e` (testovací hodnoty bez secretů).
  Ověř `git check-ignore .env` před prvním commitem.
- `BACKUP_CRYPT_PASSWORD` a `BACKUP_CRYPT_SALT` patří **hned** do správce hesel – bez nich zálohy nikdo
  neobnoví. Řekni to uživateli.

## 3. GitHub

`make github-settings` (gh přihlášené jako admin repa). „Use this template“ nastavení nepřenáší:

- „Allow auto-merge“,
- ruleset „Main rules“: povinné joby z `tests.yml`, zákaz smazání a force-push `main`, bez výjimky pro admina,
- environment `production` jen pro větev `main`,
- Dependabot alerts a security updates.

Bez rulesetu by auto-merge zmergoval Dependabot PR dřív, než doběhnou testy. Ověření:

```sh
gh api repos/{owner}/{repo}/rulesets --jq '.[].name'
gh api repos/{owner}/{repo}/environments/production/deployment-branch-policies --jq '.branch_policies[].name'
```

Volitelně (skript to nedělá): `gh api -X PATCH repos/{owner}/{repo} -F delete_branch_on_merge=true`.

## 4. Nasazení – zapíná se až nakonec

Dokud chybí proměnná repozitáře `PROJECT_SLUG`, push do `main` spustí jen testy (build a deploy se
přeskočí). Zapni ji, až je server připravený a uživatel nasazení chce.

Do environment `production` (ne do repo secrets):

| Název | Typ | Obsah |
| --- | --- | --- |
| `SERVER_IP` | secret | IP serveru |
| `SSH_PRIVATE_KEY` | secret | soukromý klíč projektu (`ssh-keygen -t ed25519 -N '' -f <slug>_deploy`) |
| `PRODUCTION_ENV` | secret | celý produkční `.env` (`SITE_ENV=production`) |
| `SSH_HOST_FINGERPRINT` | proměnná | `ssh-keyscan -t ecdsa <server> \| ssh-keygen -lf -` → `SHA256:…` (ECDSA, ne ED25519) |

```sh
gh secret set PRODUCTION_ENV --env production < .env.prod
gh variable set SSH_HOST_FINGERPRINT --env production --body 'SHA256:…'
gh variable set PROJECT_SLUG --body <slug>        # až jako poslední krok
```

- Veřejný klíč na server do `~deployer/.ssh/authorized_keys` jako `restrict ssh-ed25519 …`.
- `PROJECT_SLUG` v `PRODUCTION_ENV` = proměnná repozitáře, jinak deploy skončí chybou.
- Turnstile: oba klíče, nebo žádný (`deploy.sh` odmítne jen jeden).

## 5. Po prvním nasazení

1. `make caddy-snippet` → PR do `forpsi-proxy` (`Caddyfile`, `Caddyfile.local`, síť `<slug>_edge`
   v jejím `docker-compose.yml`, tabulka projektů v README). Až když DNS míří na server.
2. Directus: přihlášení admina, 2FA, změna hesla; klientům role **Editor**, ne Administrator.
3. `docker stats --no-stream` proti `mem_limit` (README kap. 7) a první noční záloha
   (`backup-check.yml` zelený).

## Kontrolní seznam na konec

- [ ] `make test` a `make e2e` zelené.
- [ ] `git ls-files | grep -E '(^|/)\.env'` vrátí jen `.env.example` a `.env.e2e`.
- [ ] Ruleset, environment `production`, auto-merge ověřené přes `gh api`.
- [ ] Uživateli předán seznam klíčů, které ještě chybí (Brevo, Turnstile, R2, Sentry, GTM).
