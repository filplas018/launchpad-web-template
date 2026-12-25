---
name: security-baseline
description: Použij při review PR a u změn, které se dotýkají bezpečnosti nebo osobních údajů – formuláře a API, oprávnění Directusu, secrets a .env, GitHub Actions, Caddy hlavičky a CSP, skripty třetích stran, cookies a GDPR, zálohy. Kontrolní seznam podle architektury šablony Launchpad.
---

# Bezpečnostní minimum

Architektura a důvody jsou v README kap. 1 (síť, formuláře, Directus, Caddy), 4 (cookies, GDPR)
a 5–6 (zálohy, CI/CD). Tady je, co při změně ověřit. Kde jde o diff celého PR, použij navíc skill
`differential-review`, pokud je nainstalovaný.

## Secrets

- [ ] Žádné `.env*` kromě `.env.example` a `.env.e2e` v gitu (`git ls-files | grep -E '(^|/)\.env'`).
      `.env.e2e` obsahuje jen testovací hodnoty – nikdy do něj nepřidávej skutečný klíč.
- [ ] Nový secret: do `.env.example` jen název s popisem a prázdnou nebo zjevně testovací hodnotou,
      skutečná hodnota do `PRODUCTION_ENV` v environment `production` (ne repo secret).
- [ ] Žádné `NEXT_PUBLIC_*`. Hodnoty pro prohlížeč čte root layout za běhu; image je jeden pro
      všechna prostředí.
- [ ] Žádný secret v logu, v chybové hlášce, v textu skriptu na serveru (deploy posílá secrets jako
      soubory v `release-secrets/`, ne v `script:`), ani v URL.

## Formuláře a vstupy

- [ ] Validace na klientu (Zod) i na serveru. Server nikdy nevěří klientské validaci.
# >>> backend
- [ ] Backend validuje Pydantic schématem v `schemas.py`, router jen volá service.
# <<< backend
- [ ] Honeypot, Turnstile (oba klíče, nebo žádný) a rate limit 5/min z IP drží i nový formulář.
- [ ] IP se neukládá čitelně (rate limit používá HMAC), logy bez IP, e-mailů a obsahu formulářů.
- [ ] Žádná Server Action pro formuláře (server by viděl IP kontejneru, ne klienta).
- [ ] Interní endpoint (`/internal/*`) má vlastní autentizaci (Bearer secret, porovnání v konstantním čase).
# >>> backend
- [ ] SQL jen v `repository.py` přes SQLAlchemy, žádné skládání SQL z řetězců. Nová data s osobními
      údaji mají lhůtu výmazu jako `app/modules/forms/retention.py` a jsou uvedená na stránce Ochrana
      osobních údajů.
# <<< backend

## Directus

- [ ] Veřejná policy čte jen soubory `image/*` a `video/*` – žádná nová oprávnění pro veřejnou roli.
- [ ] Obsah čte frontend tokenem „Web – čtení obsahu“; publikovatelné kolekce filtrují `status = published`.
- [ ] Editor nemění schéma, uživatele, role ani Flows. Klienti dostávají roli Editor.
- [ ] Nevypínej `enforce_tfa`, délku hesla ani `auth_login_attempts`.
- [ ] Obrázky jen přes presety `web-<šířka>` (žádné libovolné transformace).
- [ ] Změny oprávnění projdi v diffu `cms/directus-config/collections/permissions.json` (skill `directus-schema`).

## Web, Caddy, třetí strany

- [ ] `deploy/Caddyfile.snippet`: limit těla 1 MB, HSTS, `X-Frame-Options: DENY`, `nosniff`,
      `Referrer-Policy`, `Permissions-Policy`, CSP s `frame-ancestors 'none'` – neoslabuj je.
      `/server/health` Directusu zůstává zvenku 404.
- [ ] Nový skript, font, mapa nebo iframe třetí strany = přenos dat (IP) třetí straně: potřebuje
      souhlas (GTM a Consent Mode, `features/cookie-consent`), nebo ho nahraď lokální verzí. Doplň
      cookies do `CookiePolicy` a zpracovatele do textu Ochrany osobních údajů v seedu.
- [ ] Odkazy ven s `target="_blank"` mají `rel="noopener noreferrer"`.
- [ ] `dangerouslySetInnerHTML` jen pro JSON-LD přes `serializeJsonLd` (`components/StructuredData`)
      a statický skript v `layout.tsx`. Text z CMS se vykresluje přes `react-markdown` (bez
      `rehype-raw`), ne jako HTML.

## CI/CD a závislosti

- [ ] Akce GitHub Actions připnuté na celé SHA s komentářem verze (`uses: owner/akce@<sha> # vX.Y.Z`).
- [ ] `permissions:` workflow a jobů minimální; `contents: read`, jinak jen konkrétní zápis.
- [ ] Nic z `pull_request` nedostane secrets z environment `production` (jen větev `main`).
- [ ] Žádný `pull_request_target` s checkoutem kódu z PR.
- [ ] Nová závislost: je potřeba? Udržovaná? Licence? `npm audit --omit=dev` ve `frontend/`.
      Rizika dodavatelského řetězce posoudí skill `supply-chain-risk-auditor`, pokud je nainstalovaný.
- [ ] Ruleset „Main rules“ a povinné kontroly odpovídají jobům v `tests.yml` (`make github-settings`).

## Zálohy

- [ ] Zálohy do R2 jen přes šifrovaný remote `enc:` (`BACKUP_CRYPT_PASSWORD`, `BACKUP_CRYPT_SALT`).
- [ ] Nová data mimo databázi a volume `uploads` (soubory na disku kontejneru) nejsou v záloze –
      doplň je do `backup/`, nebo je ulož do Directusu.

## Jak reportovat

U každého nálezu: soubor a řádek, co se může stát (kdo, jak, dopad), jak to opravit. Nejisté nálezy
označ jako nejisté. Nehlas „bezpečné“ bez prošlého seznamu výše pro změněné části.
