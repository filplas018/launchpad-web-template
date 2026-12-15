# Launchpad Web Template

Šablona pro klientské weby a blogy. Z GitHub šablony vznikne repozitář, `make init` vybere variantu
s backendem nebo bez něj a po nastavení secretů se web po každém pushi do `main` otestuje, sestaví
a nasadí. Obsah webu klient spravuje v Directusu: stránky skládá z bloků, upravuje menu, texty
a fotky a určuje, kam chodí zprávy z formulářů.

Weby běží na sdíleném serveru u Forpsi (8 vCPU, 16 GB RAM) za centrální Caddy proxy z repozitáře
[`forpsi-proxy`](https://github.com/filplas018/forpsi-proxy) (soukromý repozitář), dnes vedle
webů javim a coufal.
Přebírají její konvence: vlastní síť projektu `<slug>_edge`, ke které se Caddy připojí, společný zámek nasazení
`/tmp/forpsi-deploy.lock`, limity paměti kontejnerů a zálohy do Cloudflare R2 hlídané z GitHub
Actions.

Ukázkový obsah patří vymyšlené firmě Launchpad (úvod, služby, kontakt, blog, ochrana osobních údajů).

---

## Tech stack

| Část | Technologie |
|---|---|
| Frontend | Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript, Tailwind CSS 4, Zod, Lenis |
| Backend (volitelný) | FastAPI, Python 3.13, Pydantic, SQLAlchemy 2 async + psycopg 3, Alembic, structlog |
| CMS | Directus 11, vlastní image s `directus-sync` (Directus 12 až s jeho podporou v `directus-sync`) |
| Databáze | PostgreSQL 18, jedna databáze s oddělenými schématy a rolemi |
| Cache | Redis 8, jen rate limit a jen s backendem |
| E-maily | Mailpit lokálně a v E2E; v produkci Brevo API (formuláře) a SMTP relay Brevo (Directus: obnova hesla, pozvánky) |
| Zálohy | kontejner s crondem, `pg_dump` + `rclone` do Cloudflare R2 |
| Proxy | Caddy z `forpsi-proxy` (vlastní Caddy má jen E2E) |
| CI/CD | GitHub Actions, image v GHCR, Dependabot |
| Observabilita | Sentry (frontend i backend, volitelné), JSON logy |

---

## Varianty projektu: s backendem a bez backendu

Šablona obsahuje obě varianty. Volí se jednou při založení projektu příkazem
`make init BACKEND=yes|no` (kap. 8).

| | S backendem (`BACKEND=yes`) | Bez backendu (`BACKEND=no`) |
|---|---|---|
| Kontejnery | frontend, **backend**, **redis**, directus, postgres, backup | frontend, directus, postgres, backup |
| `POST /api/forms/contact` | Caddy → FastAPI (`app/modules/forms`) | Caddy → route Next.js (`src/app/api/forms/contact`) |
| Zpráva z formuláře | uloží se do `app.contact_submissions` (smaže se po 3 letech) a odejde e-mailem | odejde jen e-mailem, nikam se neukládá |
| Selhání e-mailu | odesílatel vidí úspěch (zpráva je v DB), chyba jde do Sentry | odesílatel vidí chybu 502 a může to zkusit znovu, chyba jde do Sentry |
| Rate limit (5/min/IP) | Redis | paměť procesu Next.js |
| Databáze | schéma `public` (Directus) + `app` (role `app`, Alembic) | jen `public` (Directus) |
| CI | navíc testy backendu a typy z OpenAPI | frontend a typy CMS |

Prohlížeč žádný rozdíl nepozná. Adresa, tělo i odpovědi jsou stejné (403 Turnstile, 429 rate
limit), stejně jako honeypot a Turnstile. Příjemce určuje provozovna vybraná v bloku Formulář.
Server ji načte z `/items/locations/<id>` Directusu (tokenem jen pro čtení), a když nejde načíst nebo nemá
e-mail, použije `CONTACT_EMAIL_TO`. Bez backendu dostává e-mailové proměnné (`BREVO_API_KEY`,
`MAIL_FROM`, `TURNSTILE_SECRET_KEY` …) frontend. Lokálně a v E2E posílá do Mailpitu přes jeho
HTTP API. Backend se vyplatí, jakmile web potřebuje data na serveru: uložené zprávy, objednávky
nebo vlastní API.

Části jen jedné varianty jsou v souborech mezi značkami `# >>> backend` / `# <<< backend`
a `# >>> no-backend` / `# <<< no-backend` (v TS se píše `//`, v SQL `--`). Bloky `# >>> template`
patří jen repozitáři šablony. `scripts/init-project.sh` značky podle volby odstraní a smaže soubory
druhé varianty:

- bez backendu zmizí `backend/`, `docker-compose.test.yml`, `postgres/init/02-app.sh` a typy z OpenAPI,
- s backendem zmizí route formuláře ve frontendu.

Novou část jen pro jednu variantu obal novým blokem se značkami. Variantu bez backendu ověřuje
v repozitáři šablony job „Šablona – projekt bez backendu“ v `tests.yml` (init, frontend, E2E).

---

## Rychlý start

Potřebuješ Docker s Compose v2, `make` a lokálně běžící
[`forpsi-proxy`](https://github.com/filplas018/forpsi-proxy). V jejím repozitáři vytvoř
`docker-compose.override.yml`, který místo produkčního `Caddyfile` připojí `Caddyfile.local`
a Caddy připojí k síti projektu `<slug>_edge` (postup je v jejím README), a spusť
`docker compose up -d`. Síť `<slug>_edge` založí `make up`, takže `make up` spusť dřív než proxy.
Caddy pak poslouchá na portech 80/443. Lokálně může běžet jen jedna proxy, `hetzner-proxy` zabírá
stejné porty.

```sh
cp .env.example .env    # PROJECT_SLUG, SITE_DOMAIN=<slug>.localhost, hesla (openssl rand -hex 32)
make caddy-snippet      # výstup vlož do forpsi-proxy/Caddyfile.local a ve forpsi-proxy spusť:
                        # docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
make up                 # build, start, (migrace,) stav Directusu z cms/, výchozí obsah a fotky
```

| Adresa | Co tam je |
|---|---|
| `https://<slug>.localhost` | web |
| `https://<slug>.localhost/api/docs` | dokumentace API (jen s backendem a mimo produkci) |
| `https://cms.<slug>.localhost` | Directus (`ADMIN_EMAIL` / `ADMIN_PASSWORD` z `.env`) |
| `https://mail.<slug>.localhost` | Mailpit, zachycené e-maily |

Certifikáty vydává lokální CA Caddy. Buď spusť `caddy trust` v kontejneru forpsi-proxy, nebo
přidej výjimku v prohlížeči.

`docker-compose.override.yml` se lokálně načte automaticky. Builduje ze zdrojáků, připojí je jako
bind mount (hot reload přes `next dev` a `uvicorn --reload`) a přidá Mailpit. Zálohovací kontejner
lokálně neběží; když ho potřebuješ, spusť `docker compose --profile backup up -d backup`.

### Příkazy

`make help` vypíše přehled. Cíle označené (B) existují jen s backendem.

| Příkaz | Co dělá |
|---|---|
| `make up` / `make down` | start lokálního prostředí (vytvoří síť `<slug>_edge`, je-li potřeba, pak migrace, `cms-push`, `cms-seed`) / zastavení, data ve volumes zůstanou |
| `make logs` | logy všech služeb |
| `make test` | všechny testy; `make test-frontend` (ESLint, tsc, Vitest s coverage), `make test-backend` (B: Ruff, mypy, pytest s coverage, test migrací) |
| `make e2e` | Playwright proti produkčním image za Caddy (`scripts/e2e.sh`) |
| `make types` | přegeneruje typy do `frontend/src/generated/` (CMS vyžaduje běžící Directus) |
| `make migration m="popis"` / `make migrate` | (B) nová Alembic migrace z modelů / `alembic upgrade head` |
| `make cms-pull` / `make cms-push` | stav Directusu do `cms/directus-config` / z něj do lokálního Directusu |
| `make cms-seed` | výchozí obsah do prázdného Directusu (existující obsah nepřepíše) |
| `make caddy-snippet` | Caddy blok pro `forpsi-proxy` vyplněný z `.env` (při `SITE_ENV=local` i Mailpit) |
| `make github-settings` | auto-merge a ruleset `main` s povinnými kontrolami (gh CLI, admin repozitáře) |
| `make init BACKEND=yes\|no` | založení projektu ze šablony, jen v repozitáři šablony |

---

## Obsah webu v Directusu

V kódu nejsou texty ani fotky webu. Stránky, menu i obsah klient spravuje v administraci Directusu
a změna se na webu projeví hned: Flow „Revalidace frontendu“ hlídá všechny obsahové kolekce včetně
bloků (kap. 2). V kódu zůstávají komponenty bloků, šablony stránky služby a článku a drobné texty
rozhraní (popisky polí formuláře, „Otevírací doba“, stránka 404).

| V administraci | Co obsahuje |
|---|---|
| **Nastavení webu** | Název, podtitul, logo (světlé i tmavé), výchozí SEO popis a obrázek pro sdílení, tlačítko v hlavičce, texty patičky, povinné údaje o firmě, stránka o ochraně osobních údajů, texty šablony stránky služby a provozovna, na kterou chodí její formulář |
| **Stránky** | Název, adresa (`/` = úvod, `/o-nas`, `/o-nas/tym` …), stav, SEO a **bloky** shora dolů. Bloky se přidávají tlačítkem Vytvořit, řadí přetažením a mažou košem. Stránka ve stavu koncept nebo archiv na webu není. |
| **Menu** | Odkazy v hlavičce a patičce: text, stránka (nebo jiný odkaz), zobrazit/skrýt, pořadí přetažením |
| **Obsah** → Služby | Karta služby a její stránka `/sluzby/<adresa>`: ikona, fotka, text v Markdownu, body „Co zahrnuje“ |
| **Obsah** → Provozovny | Sídlo a pobočky: adresa, mapa, telefon, e-mail, **otevírací doba** (řádky dny + čas), výzva na kartě. **E-mail provozovny určuje, kam chodí formuláře, které ji mají vybranou.** Telefon první provozovny je v mobilním menu. |
| **Obsah** → Články | Články pro blok „Výpis článků“ a stránky `/blog/<adresa>` |
| **Obsah** → Bannery | Banner přes stránku (`features/promo-banner`), popis níže |

**Bannery.** Banner se zobrazí přes stránku se zatmaveným pozadím a animací. Má nadpis, obrázek,
text v Markdownu a tlačítko. Rozložení je obrázek nahoře, vlevo, nebo jen obrázek (grafika
s textem, klik vede na odkaz). Barvy jsou světlé, tmavé, nebo barva webu. Dál se nastavuje termín
Od–Do, prodleva po otevření stránky a počet dní, na který se po zavření skryje. Zavírá se křížkem,
Esc, klikem vedle nebo tlačítkem. Prohlížeč si zavření pamatuje v `localStorage` pod klíčem
`promo-banner`; jiný banner se ukáže hned. Na webu je vždy nejvýš jeden: první zveřejněný
v pořadí, kterému běží termín. Vyhodnocuje se při každém zobrazení stránky. Je-li otevřená cookie
lišta, banner počká, až v ní návštěvník rozhodne.

Bloky stránek jsou kolekce `block_*`. V administraci jsou skryté a upravují se přímo na stránce.
Komponenty jsou v `frontend/src/features/page-builder/blocks/`.

| Blok | Co zobrazí |
|---|---|
| Úvodní fotka s nadpisem | Fotka přes celou šířku (3 výšky), nadpis, text, tlačítka. Stránka bez něj začíná tmavým pruhem s názvem. |
| Text | Nadpis a text v Markdownu, pod sebou nebo vedle sebe, pozadí, tlačítko, volitelně karta provozovny vedle |
| Text s čísly | Text vlevo, velká čísla v barvě webu vpravo |
| Přehled služeb | Karty z Obsah → Služby |
| Fotodlaždice | Fotky s nadpisem a textem zadané přímo v bloku (řazení přetažením): text přes fotku, nebo karta s fotkou nahoře |
| Fotka a text | Fotka vlevo nebo vpravo, nadpis, text, tlačítko, pozadí |
| Tmavý pruh s výhodami | Tmavý pruh s fotkou v pozadí a odrážkami |
| Postup (kroky) | Očíslované karty |
| Časté dotazy | Rozbalovací otázky a odpovědi |
| Provozovny | Karty provozoven s otevírací dobou a výzvou |
| Kontaktní osoby | Kartičky lidí zadaných přímo v bloku (řazení přetažením): fotka nebo silueta muže či ženy, jméno, pozice, telefon, e-mail; pozadí. Řady se vyrovnávají podle počtu (5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3). |
| Formulář | Formulář se zprávou na e-mail vybrané provozovny a její kontakty; kotva (`#formular`) pro tlačítka |
| Výzva (barevný pruh) | Nadpis, text, tlačítko |
| Výpis článků | Všechny články, nebo zadaný počet |

- **Nový typ bloku:** kolekce `block_<název>` v Directusu přidaná do vazby Many-to-Any pole
  `pages.blocks`, komponenta v `page-builder/blocks/`, větev ve `features/page-builder/index.tsx`
  a název kolekce v `BLOCK_COLLECTIONS` (`lib/directus/pages.ts`). Chybějící větev odhalí
  TypeScript. Nakonec `make cms-pull` a `make types`.
- **Vzhled:** barva webu je škála `brand-*` (výchozí je Tailwind sky) a `on-brand` (text na ní)
  v `@theme` v `frontend/src/app/globals.css`, spolu s tmavými `ink` / `ink-soft` a světlou
  `surface`. Nový web je změní na jednom místě; jak dodržet kontrast, popisuje komentář tamtéž.
  Písmo je systémové, vlastní se přidá přes `next/font/local`.
- **Pohyb:** plynulé scrollování (Lenis) a animace prvků při scrollu jsou v
  `components/ScrollEffects`. Animuje se prvek s atributem `data-reveal`. Položky mřížky navíc
  dostanou `style={revealDelay(index)}` z `lib/reveal.ts`, aby vyjížděly postupně. Úvodní fotka se
  animuje čistě v CSS. Bez JavaScriptu nebo se systémovým „omezit pohyb“ je všechno vidět hned
  a bez animací.
- **Vyhrazené adresy:** `/sluzby/<cokoliv>` a `/blog/<cokoliv>` patří šablonám služby a článku,
  validace pole Adresa v CMS je odmítne.
- **Koncepty:** frontend a backend čtou Directus tokenem uživatele „Web – čtení“, jehož role vidí
  jen publikované stránky a jejich pořadí bloků. Kolekce bloků stav nemají, takže tento token přečte
  i blok rozpracované stránky; bez tokenu (veřejná role) přes API nejde přečíst nic kromě obrázků
  (kap. 1).
- **Schéma** (kolekce, pole, oprávnění, Flow, výchozí sloupce seznamů) je v gitu
  v `cms/directus-config` (kap. 5). Mění se lokálně v administraci a ukládá přes `make cms-pull`.
- **Výchozí obsah** je v `cms/seed/`: `content.mjs` (stránky z bloků, menu, provozovny, služby …)
  a fotky z fotobanky s ukázkovým logem v `images/` (licence v `CREDITS.md`). `seed.mjs` ho nahraje
  jen do **prázdného** Directusu; pozná to podle existence Nastavení webu. Spouští ho `make up`,
  `make cms-seed`, E2E i `deploy.sh`, úpravy klienta tedy nikdy nepřepíše. Bloky dostanou v seedu
  pořadí (`pages_blocks.sort`). Bez něj by Directus vracel bloky v pořadí uložení a úprava bloku
  by ho mohla přesunout na konec stránky.

---

## Architektura a uspořádání kódu

1. **Jeden soubor, jedna odpovědnost.**
   - Backend: každý modul v `app/modules/<modul>/` (`forms`, `health`) má vlastní `router.py`,
     `schemas.py`, `service.py`, `repository.py` a podle potřeby `models.py`. Pomocné části
     modulu mají vlastní soubory (`forms/recipients.py`, `retention.py`, `turnstile.py`). Sdílená
     infrastruktura (konfigurace, DB, Redis, e-maily, logování, Sentry, rate limit) je v `app/core/`.
   - Frontend: komponenty v `src/components/<Název>/` a funkční celky v `src/features/<název>/`,
     každá v adresáři s `index.tsx`. Logika je v hoocích (`use*.ts`) a čistých modulech, testy leží
     vedle (`*.test.ts(x)`). Přístup k Directusu je v `src/lib/directus/`.
2. **Tenké vstupy.** Endpointy FastAPI validují vstup (Pydantic) a volají service vrstvu, SQL je
   v repository. Route a stránky Next.js (`page.tsx`, `route.ts`) jen předávají data do `lib/`
   a `features/`.
3. **Coverage gate 100 % na doménovou logiku.** Pod 100 % (řádky i větve) testy selžou.
   - Backend (`pyproject.toml`): celé `app/` kromě `main.py`, `core/config.py`
     a `core/dependencies.py`, tedy vstupního bodu, DI wiringu a konfigurace z prostředí.
   - Frontend (`vitest.config.mts`): hooky `use*.ts`, `src/lib/`, `src/features/**/*.ts` a vyjmenované
     komponenty s větvením.
   - Mimo gate jsou vygenerované typy, `page.tsx`/`layout.tsx`/`route.ts` a konfigurace. Ty pokrývají
     E2E testy Playwright.
4. **Typy se nepíší ručně.** Generují se a commitují do `frontend/src/generated/`:
   - `api.ts` (jen s backendem): `python -m app.openapi_export` vypíše OpenAPI bez běžícího
     serveru do `backend/openapi.json`, z něj `openapi-typescript`.
   - `directus.ts`: `directus-sdk-typegen` z Directusu se stavem z `cms/`.

   CI typy přegeneruje a selže na `git diff` (`scripts/check-types.sh`). Testy backendu navíc
   porovnají `openapi.json` s kódem. Změna API nebo CMS bez nových typů tak neprojde a neošetřená
   změna ve frontendu skončí chybou TypeScriptu.

---

## 0. Napojení na forpsi-proxy

Caddy z `forpsi-proxy` směruje provoz na kontejnery podle jejich **DNS jména v síti projektu
`<slug>_edge`**. Každý projekt má vlastní síť a Caddy je připojený ke všem (`forpsi-proxy`
`docker-compose.yml`); projekty mezi sebou žádnou síť nesdílejí.

- **`PROJECT_SLUG`** (např. `acme`, jen `[a-z0-9]`, unikátní na serveru) je identita projektu:
  - `docker-compose.yml` má `name: ${PROJECT_SLUG}` a každá služba
    `container_name: ${PROJECT_SLUG}_<služba>` (`acme_frontend`, `acme_directus`, …).
  - **Adresy mezi kontejnery vždy používají `container_name`, nikdy název služby.** Compose
    registruje název služby jako alias v každé síti služby. Caddy je ve všech sítích projektů
    a dva weby ze šablony mají stejné názvy služeb, takže by v něm Docker DNS kontejnery se stejným
    aliasem střídal a požadavky by padaly do cizího projektu (ověřeno na Dockeru 29).
  - Volumes mají pevné názvy `${PROJECT_SLUG}_postgres_data` a `${PROJECT_SLUG}_uploads`, takže
    přežijí přesun nebo přejmenování složky projektu.
- **Domény:**
  - `example.cz` → Next.js, `example.cz/api/*` → FastAPI. Jde o stejný origin, takže CORS není
    potřeba. Bez backendu jde i `/api/*` na Next.js.
  - `www.example.cz` → trvalé přesměrování na `example.cz` (kanonická doména).
  - `cms.example.cz` → Directus (administrace a `/assets/*` pro obrázky), s hlavičkou
    `X-Robots-Tag: noindex, nofollow`.
  - `/internal/*` vrací zvenku 404. Revalidační endpoint je dostupný jen z Docker sítě.
- **Caddy blok** je šablona `deploy/Caddyfile.snippet`. `make caddy-snippet` ho vypíše vyplněný
  z `.env`. Vkládá se ručně pull requestem do `forpsi-proxy/Caddyfile` (produkce, se `SITE_DOMAIN`
  z produkčního `.env`) a `Caddyfile.local` (`<slug>.localhost`) spolu s řádkem v tabulce projektů
  v README `forpsi-proxy`. Její deploy Caddy plynule reloadne. FastAPI dostává cestu včetně `/api`,
  routery jsou montované pod tímto prefixem.
- **Složka na serveru:** `/home/deployer/<slug>`.

---

## 1. Síť, bezpečnost a formuláře

- **Sítě v Compose:**
  - `edge` (`<slug>_edge`, externí, zakládá ji `make` / `deploy.sh` / `scripts/*.sh`): služby, na
    které směruje Caddy, a jejich odchozí provoz. Kromě Caddy v ní nejsou kontejnery jiných projektů.
  - `data` (`internal: true`): privátní síť projektu bez přístupu ven, je v ní databáze a cache.
  - `default`: odchozí provoz služeb mimo `edge` a publikace portu Postgresu na loopback.

  | Služba | `edge` | `data` | `default` | Proč |
  |---|---|---|---|---|
  | `frontend` | ✔ | – | – | Caddy; SSR volá Directus (a backend), odchozí Brevo a Sentry |
  | `backend` (B) | ✔ | ✔ | – | Caddy (`/api`), Directus, Brevo, Sentry; most k DB a Redisu |
  | `directus` | ✔ | ✔ | – | Caddy (`cms.`), webhook na frontend, SMTP Brevo; most k DB |
  | `postgres` | – | ✔ | ✔ | `127.0.0.1:${DB_HOST_PORT}` pro SSH tunel |
  | `redis` (B) | – | ✔ | – | jen rate limit, bez portů |
  | `backup` | – | ✔ | ✔ | DB a odchozí spojení do R2 |
  | `mailpit` (lokál, E2E) | ✔ | ✔ | – | UI přes Caddy, e-maily z backendu a Directusu (SMTP) nebo frontendu (HTTP API) |
  | `caddy` (jen E2E) | ✔ | – | – | stejné směrování jako produkce |

- **Postgres** publikuje port jen na loopback serveru (`127.0.0.1:${DB_HOST_PORT}:5432`). Z internetu
  je nedostupný a připojuje se přes SSH tunel v DBeaveru nebo pgAdminu: SSH `deployer@<server>`,
  DB host `127.0.0.1`, port `DB_HOST_PORT`. `DB_HOST_PORT` je unikátní na serveru (javim má 5436,
  coufal 5437). Postgres je i v síti `default`, protože kontejner jen v `internal` síti
  port publikovat nemůže (ověřeno na Dockeru 29).
- **Projekty jsou od sebe oddělené sítí.** Kontejnery jiných projektů na serveru se na frontend,
  backend ani Directus nedostanou a nemůžou jim podvrhnout `X-Forwarded-For`. Interní endpointy
  mají přesto vlastní autentizaci (revalidace přes Bearer secret).
- **Skutečná IP klienta:** Caddy nastavuje `X-Forwarded-For` a hodnotu od klienta zahazuje. Backend
  běží s `uvicorn --proxy-headers --forwarded-allow-ips="*"`, route Next.js bere poslední položku
  hlavičky. Pokud se před doménu zapne proxy Cloudflare, je potřeba `trusted_proxies` v globální
  konfiguraci `forpsi-proxy`, což se týká všech projektů.
- **Odesílání formulářů:** prohlížeč posílá formulář přímo na `/api/forms/contact`. Na klientu ho
  validuje Zod, na serveru Pydantic (backend) nebo Zod (route Next.js). Server Action se
  nepoužívá, protože server by místo IP klienta viděl IP kontejneru frontendu.
- **Rate limit:** 5 odeslání za minutu z jedné IP. Klíč je HMAC IP, takže IP se nikde neuchovává
  čitelně.
  - S backendem: Redis, pevné okno 60 s, klíč přes `RATE_LIMIT_SECRET`. Frontend do Redisu ani DB
    nepřistupuje a v síti `data` není.
  - Bez backendu: paměť procesu Next.js s náhodným klíčem procesu. Restart kontejneru limity
    vynuluje a frontend nesmí běžet ve více replikách.
- **Honeypot:** každý formulář má skryté pole. Když ho bot vyplní, server vrátí stejnou úspěšnou
  odpověď jako jindy, ale nic neuloží ani neodešle.
- **Cloudflare Turnstile** zastaví i bota napsaného přímo na formulář, kterého honeypot nechytí.
  - Klíče `TURNSTILE_SITE_KEY` (veřejný) a `TURNSTILE_SECRET_KEY` (server) se nastavují oba, nebo
    žádný, což Turnstile vypne. `deploy.sh` nasazení s jedním klíčem odmítne.
  - Skript `challenges.cloudflare.com` se načte až při prvním focusu ve formuláři
    (`features/contact-form/useTurnstile.ts`). Ověří neviditelně a políčko „Nejsem robot“ ukáže jen
    při podezřelém provozu.
  - Server token ověří přes siteverify (`app/modules/forms/turnstile.py`, bez backendu
    `features/contact-form/server/turnstile.ts`). Odmítnutý nebo chybějící token vrátí 403 a nic
    se neuloží. Když je Cloudflare nedostupný nebo je secret chybný, vrátí 503 a chyba jde do Sentry.
  - Honeypot se vyhodnotí dřív, takže na zjevného bota se Cloudflare vůbec nevolá.
  - Lokálně a v E2E se používají testovací klíče Cloudflare, které vždy projdou (`.env.example`,
    `.env.e2e`).
- **Directus:**
  - Veřejná role (bez tokenu) vidí jen soubory typu `image/*` a `video/*` (média na webu). Obsah,
    koncepty, nastavení ani jiné soubory (PDF, dokumenty) přes API bez tokenu přečíst nejde.
  - Frontend a backend čtou obsah tokenem `DIRECTUS_READ_TOKEN` uživatele „Web – čtení“. Uživatele
    zakládá a token mu nastavuje `cms/access/web-reader.mjs` po každém `directus-sync push`
    (`make cms-push`, `deploy.sh`, E2E). Nemá e-mail ani heslo, takže se jím nejde přihlásit ani ho
    zablokovat hádáním hesla, a jeho policy povoluje token jen z privátních adres (Docker sítě).
  - Obrázky se transformují jen podle presetů `web-<šířka>` (`settings.json`,
    `frontend/src/lib/directus/image-presets.ts`), libovolné `?width=…` Directus odmítne – jinak by
    šlo každou kombinací parametrů vyrobit nový soubor na disku. Nejvýš 4 transformace najednou.
  - Klienti mají roli **Editor** (policy „Editor – obsah webu“): obsah webu, soubory a vlastní
    profil. Nastavení Directusu, schéma, uživatele, role a Flows mění jen Administrator.
  - **Dvoufázové ověření je povinné** pro Administrator i Editor (`enforce_tfa`): kdo ho nemá,
    nastaví si ho v administraci hned po přihlášení (aplikace typu Google Authenticator).
  - Hesla aspoň 12 znaků a účet se po 25 chybných přihlášeních pozastaví (`auth_login_attempts`).
    IP rate limiter Directusu je vypnutý: `directus-sync push` a seed běží uvnitř kontejneru z jedné
    IP a limiter by je odmítl.
  - Statický token `DIRECTUS_ADMIN_TOKEN` (directus-sync, seed, E2E) patří servisnímu uživateli
    „Nasazení“ bez e-mailu a hesla, ne lidskému adminovi. Přesouvá ho `cms/access/deploy-token.mjs`
    po každém `directus-sync push`. Zablokování admina hádáním hesla tak nasazení nerozbije.
- **Caddy** (`deploy/Caddyfile.snippet`): na web jen požadavky do 1 MB (větší = 413 dřív, než je
  načte aplikace) a bezpečnostní hlavičky HSTS, `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy` a CSP s `frame-ancestors 'none'`. CSP neomezuje skripty,
  protože GTM načítá značky z různých domén. Na `cms.` HSTS, `nosniff` a `Referrer-Policy`; CSP
  nastavuje Directus sám.
- **Dokumentace API** (`/api/docs`, `/api/openapi.json`) je na produkci vypnutá.

---

## 2. Cache a revalidace

- Každý fetch z Directusu má tag své kolekce. Stránka s bloky má tagy všech svých kolekcí.
- **Flow „Revalidace frontendu“** v Directusu reaguje na `items.create`, `items.update`
  a `items.delete` obsahových kolekcí včetně bloků. Posílá `POST` s tělem
  `{ "collection": "<kolekce>" }` na `{{$env.REVALIDATION_URL}}`, což je
  `http://${PROJECT_SLUG}_frontend:3000/internal/revalidate` přes síť projektu, ne přes Caddy.
  Adresa i secret jsou v prostředí (`FLOWS_ENV_ALLOW_LIST=REVALIDATION_SECRET,REVALIDATION_URL`),
  takže stav `cms/` je stejný pro všechny projekty ze šablony.
- **`/internal/revalidate`** (`src/app/internal/revalidate/route.ts`) vyžaduje
  `Authorization: Bearer <REVALIDATION_SECRET>` a porovnává ho v konstantním čase. Tělo validuje
  Zod a zavolá `revalidateTag(collection)`.
- Cache Next.js žije v souborovém systému kontejneru. Nový kontejner při nasazení začíná
  s prázdnou cache. Frontend běží v jedné instanci; víc replik by potřebovalo sdílený cache
  handler.

---

## 3. SEO

- **Metadata:** stránky z CMS, služby i články mají `generateMetadata()`: title, description,
  kanonickou URL bez `www`, Open Graph a Twitter Card. Výchozí popis a obrázek bere z Nastavení webu.
- **`sitemap.ts`** se generuje z publikovaných položek Directusu.
- **Strukturovaná data (JSON-LD, `lib/structured-data.ts`):** layout vloží firmu (`BUSINESS_TYPE`,
  výchozí `LocalBusiness`, `@id` `<SITE_URL>/#firma`) z Nastavení webu. Přidá první provozovnu
  (adresa, kontakty, otevírací doba ve tvaru „Pondělí – Pátek“ + „9:00 – 17:00“, jiné řádky se
  vynechají), IČO a DIČ z povinných údajů a seznam služeb. Stránka služby přidá `Service` s firmou
  jako poskytovatelem. Výsledek ověří [Rich Results Test](https://search.google.com/test/rich-results).
- **Indexace podle `SITE_ENV`** (`production` | `staging` | `local`, běhová proměnná):
  - `production`: `robots.txt` s `Allow: /`.
  - Jinak `Disallow: /` a hlavička `X-Robots-Tag: noindex, nofollow` ze `src/proxy.ts`
    (v Next.js 16 náhrada `middleware.ts`, běží v Node runtime a čte env za běhu).
  - `robots.ts` je `force-dynamic`, jinak by se vyhodnotil při buildu.
- **Žádné `NEXT_PUBLIC_*`.** Image se builduje jednou pro všechna prostředí a build nepotřebuje
  žádné proměnné. Hodnoty pro prohlížeč (Sentry DSN, GTM ID, URL obrázků z CMS) čte root layout
  za běhu a předává je klientským komponentám; Turnstile site key stejně tak sekce s formulářem.

---

## 4. Cookies, GDPR a osobní údaje

Cookies a podobná úložiště, která nejsou nezbytná pro provoz, smí web použít jen se souhlasem
(§ 89 odst. 3 zákona o elektronických komunikacích, od roku 2022 opt-in).

- **Bez `GTM_ID` web cookie lištu nemá.** Sám neukládá žádné cookies. Do `localStorage` ukládá jen
  zavření banneru (`promo-banner`), což je volba návštěvníka a souhlas nepotřebuje. Načítá jen ze
  své domény a z CMS (systémové písmo, mapa je odkaz). Lišta ani odkaz „Nastavení cookies“ se proto
  nevykreslí.
- **Cloudflare Turnstile souhlas nepotřebuje.** Chrání formulář, který uživatel sám odesílá
  (nezbytné zpracování, oprávněný zájem podle čl. 6 odst. 1 písm. f GDPR). Za souhlasem by formulář
  po odmítnutí nešel odeslat. Stránka Ochrana osobních údajů uvádí, že Cloudflare jako zpracovatel
  vidí IP adresu a údaje o prohlížeči (výchozí text v seedu).
- **S `GTM_ID`** se zapne Google Consent Mode v2 v režimu basic. Výchozí stav je `denied` pro
  všechna úložiště a GTM se načte až po souhlasu aspoň s jednou kategorií.
- **Lišta `<CookieConsent/>`** (`frontend/src/features/cookie-consent`):
  - „Přijmout vše“ a „Odmítnout vše“ jsou na první úrovni a vypadají stejně. V Nastavení jsou
    kategorie Analytika a Marketing, nikdy předem zaškrtnuté.
  - Popis kategorií jmenuje Google, ukládané cookies a dobu uložení a odkazuje na stránku o ochraně
    osobních údajů. Web bez souhlasu funguje stejně (žádná cookie wall).
  - Souhlas se projeví hned bez reloadu. Volba je v `localStorage` (`cookie-consent`: kategorie,
    verze, čas) a platí 12 měsíců. Zvýšení `CONSENT_VERSION` vynutí nový dotaz.
  - Změnit nebo odvolat souhlas jde kdykoli přes „Nastavení cookies“ v patičce. Při odvolání dostanou
    značky hned `denied`, smažou se cookies Google (`_ga*`, `_gid`, `_gat*`, `_gcl_*`, `_gac_*`) na
    hostiteli i nadřazených doménách a stránka se znovu načte, aby už spuštěný GTM přestal běžet.
- **Sekce Cookies na stránce Ochrana osobních údajů** (`<CookiePolicy/>`) se vykresluje z kódu pod
  textem stránky z CMS. Bez `GTM_ID` uvede, že web se souhlasem nic neukládá. S `GTM_ID` vyjmenuje
  cookies (`cookie-consent`, `promo-banner`, `_ga`/`_ga_<ID>`, `_gcl_au`), předávání údajů Googlu
  do USA (EU-US Data Privacy Framework) a tlačítko „Nastavení cookies“.
- **Než zapneš GTM:** značky Google (GA4, Google Ads) kontrolují souhlas samy. Ostatním značkám
  (Meta Pixel, Sklik, Hotjar, vlastní HTML …) nastav v Consent Settings „Require additional
  consent“ (`analytics_storage` nebo `ad_storage`), jinak se spustí po jakémkoli souhlasu. Jiný
  poskytovatel než Google znamená doplnit jeho cookies do `TRACKING_COOKIE` (`gtag.ts`), do popisu
  kategorií v liště a do `COOKIES` v `CookiePolicy`.
- **Zpracování dat:**
  - IP adresy odesílatelů formulářů se neukládají; rate limit pracuje s HMAC (kap. 1).
  - Zprávy z formulářů (`app.contact_submissions`, jen s backendem) maže backend po 3 letech
    (`app/modules/forms/retention.py`, při startu a pak denně). Ze záloh v R2 zmizí po
    `BACKUP_RETENTION_DAYS`. Lhůtu i seznam zpracovatelů uvádí stránka Ochrana osobních údajů
    (výchozí text v seedu); při změně uprav obojí.
  - Logy neobsahují IP, e-maily ani obsah formulářů. Access log uvicornu je vypnutý a nahrazuje ho
    middleware bez IP a query stringu.
  - Turnstile dostane IP klienta jako `remoteip` při ověření tokenu. Token ani IP se nelogují.
  - Sentry sbírá data jako se `sendDefaultPii: false` (SDK v11 to řeší volbou `dataCollection`)
    a nemá Session Replay, ten by vyžadoval souhlas.

---

## 5. Databáze, CMS, média a zálohy

- **Jedna databáze `${PROJECT_SLUG}`, oddělená schémata a role:**
  - `POSTGRES_USER` (superuser): jen zálohy a správa.
  - Role `directus` vlastní schéma `public`, kde jsou jen tabulky Directusu.
  - Role `app` vlastní schéma `app` (`search_path=app`) s tabulkami FastAPI a Alembicu (jen s backendem).
  - Role na cizí schéma nevidí (`REVOKE`). Zakládají je `postgres/init/01-roles.sh`
    a `02-app.sh` z hesel v `.env`. Init skripty běží **jen při prvním vytvoření volume**; pozdější
    změnu hesla je potřeba udělat ručně přes `ALTER ROLE`.
- **Alembic** pracuje jen se schématem `app` (`version_table_schema="app"`, filtr `include_name`).
  Bez toho filtru by autogenerate navrhl smazání tabulek Directusu.
- **Stav Directusu v gitu (`cms/directus-config`):**
  - `directus-sync` (CLI a rozšíření `directus-extension-sync` ve vlastním image Directusu) ukládá
    schéma i konfigurační data: role, policies, oprávnění, Flows, presety. Samotný
    `directus schema snapshot` Flows ani oprávnění neobsahuje.
  - Zdrojem pravdy je lokální Directus: změna v administraci, `make cms-pull`, commit. Na produkci
    se schéma v administraci nemění, protože další nasazení by změnu přepsalo.
  - Stav je zapečený v image Directusu, na server se `cms/` nekopíruje. CLI se přihlašuje statickým
    tokenem `DIRECTUS_ADMIN_TOKEN` servisního uživatele „Nasazení“ (Directus ho nastaví jako
    `ADMIN_TOKEN` prvnímu adminovi, `deploy-token.mjs` ho přesune), takže změna hesla ani
    zablokování admina nasazení nerozbije.
- **Média** ukládá Directus lokálně (`STORAGE_LOCATIONS=local`) do volume `${PROJECT_SLUG}_uploads`.
  Není to bind mount, protože nasazení přes `rsync --delete` by ho ohrozilo. R2 slouží jen jako
  off-site záloha, ne jako živé zrcadlo ani CDN. Kdyby bylo CDN potřeba, zapne se proxy Cloudflare
  pro `cms.` (cache `/assets/*`).
- **Zálohovací kontejner `${PROJECT_SLUG}_backup`** (stejný image jako Postgres + `rclone`, crond
  v kontejneru) běží denně ve 4:00 Europe/Prague. Weby na serveru zálohují v různé hodiny (javim
  3:00, coufal 2:00); nový web zvolí volnou hodinu v `backup/crontab` a podle ní posune
  `backup-check.yml`:
  1. `pg_dump --format=custom` celé databáze, ověření `pg_restore --list`, nahrání do
     `enc:db/<razítko>.dump`,
  2. `rclone sync` médií do `enc:media/current/`, změněné a smazané soubory do
     `enc:media/archive/<razítko>/`,
  3. smazání dumpů a archivů starších než `BACKUP_RETENTION_DAYS` (výchozí 30).

  `enc:` je šifrovaný remote (rclone crypt) nad `r2:<bucket>/enc/` – obsah i názvy souborů jsou
  v R2 zašifrované klíči `BACKUP_CRYPT_PASSWORD` a `BACKUP_CRYPT_SALT`. Dump obsahuje osobní údaje
  a statické tokeny Directusu, takže samotný token k bucketu nebo účet Cloudflare k jejich přečtení
  nestačí. Klíče musí být i ve správci hesel, bez nich zálohy nejdou obnovit (`backup/README.md`).
  Každý projekt má vlastní bucket a API token jen k němu (Object Read & Write). Před každým nasazením
  proběhne záloha navíc (kap. 6).
- **Hlídání záloh v GitHub Actions** (selhání = červený běh = e-mail od GitHubu, ne přes Brevo):
  - `backup-check.yml` denně ověří, že poslední dump i synchronizace médií nejsou starší než 26 h.
  - `backup-restore-check.yml` jednou týdně pod zámkem `/tmp/forpsi-deploy.lock` udělá čerstvou
    zálohu, obnoví ji do dočasné databáze `${PROJECT_SLUG}_restore_check` v běžícím Postgresu
    a zkontroluje ji. `app.alembic_version` musí odpovídat head migraci image backendu, tabulky
    Directusu musí existovat a každý `directus_files.filename_disk` musí být v záloze médií.
    Dočasná databáze se vždy smaže.
- **Obnova** krok za krokem: [`backup/README.md`](backup/README.md).

---

## 6. CI/CD a nasazení

Workflows jsou v `.github/workflows/`. Build, nasazení a kontroly záloh běží jen s nastavenou
proměnnou repozitáře `PROJECT_SLUG`. V repozitáři šablony tedy běží jen testy.

- **`tests.yml`** běží na každé PR, při ručním spuštění a před nasazením:
  - `backend` (B): `make test-backend` v image `dev` proti dočasnému Postgresu a Redisu
    (`docker-compose.test.yml`). Spouští Ruff, mypy a pytest s coverage gate, pak test migrací:
    `upgrade head` → `downgrade base` → `upgrade head` → `alembic check`, a nakonec porovná
    `openapi.json` s kódem. Downgrade test neochrání produkční data; ta chrání záloha před nasazením.
  - `frontend`: ESLint, tsc, Vitest s coverage gate, `next build` (bez Directusu a backendu).
  - `types`: `scripts/check-types.sh` přegeneruje typy z API a CMS a selže na `git diff`.
  - `e2e`: `scripts/e2e.sh` postaví produkční image, spustí je za vlastní Caddy s vyrenderovaným
    `deploy/Caddyfile.snippet` na `https://<slug>.localhost:8443` (`docker-compose.e2e.yml`,
    `.env.e2e`) ve stejném pořadí jako `deploy.sh` a pustí Playwright. Testuje se tak stejné
    směrování (`/api`, `/internal`, `cms.`) jako v produkci. V PR se kvůli minutám Actions
    přeskakuje; přeskočený job povinnou kontrolu splní. Pro větev PR jde spustit ručně (Actions →
    Testy → Run workflow).
- **`build.yml`** builduje `frontend`, `backend` (B), `directus` a `backup` a pushuje je do GHCR jako
  `ghcr.io/<owner>/<slug>-<služba>:sha-<commit>`. Server image jen stahuje a nikdy nebuildí: build
  Next.js potřebuje 1–2 GB RAM, které tak zůstávají běžícím webům, a nasazení je rychlé.
- **`deploy.yml`** (push do `main` nebo ruční spuštění, `concurrency: deploy-production`):
  1. `tests` → `build` → `deploy`. Testy i build běží nad stejným commitem, který se nasadí (i při
     rollbacku).
  2. SCP `docker-compose.yml`, `docker-compose.prod.yml`, `deploy/`, `postgres/` a `release-secrets/`
     do `/home/deployer/<slug>_release`, pak `rsync --delete` do `/home/deployer/<slug>`. Na serveru
     není git checkout.
  3. `.env` ze secretu `PRODUCTION_ENV` s doplněnými `IMAGE_REGISTRY=ghcr.io/<owner>`
     a `IMAGE_TAG=sha-<commit>` a token GHCR jdou na server jako soubory (`release-secrets/`, práva
     600), ne v textu skriptu – ten je na serveru během nasazení vidět v seznamu procesů. Po
     použití se smažou. `PROJECT_SLUG` v secretu se musí shodovat s proměnnou repozitáře.
     `docker login ghcr.io` do vlastního `DOCKER_CONFIG` běhu, aby si souběžná nasazení různých
     projektů nepřepisovala přihlášení.
  4. `flock /tmp/forpsi-deploy.lock sh deploy/deploy.sh`, zámek je sdílený se všemi projekty
     na serveru:

     ```sh
     # COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
     # kontrola povinných proměnných a Turnstile klíčů v .env – chyba = nic se nenasadí
     $COMPOSE pull
     $COMPOSE run --rm --no-deps -T --entrypoint backup-all.sh backup  # běží-li postgres a je-li R2 (s R2 povinné BACKUP_CRYPT_*)
     $COMPOSE up -d --wait postgres redis                  # bez backendu jen postgres
     $COMPOSE run --rm --no-deps -T backend alembic upgrade head   # migrace před startem nového backendu
     $COMPOSE up -d --wait directus                        # Directus migruje své systémové tabulky
     $COMPOSE exec -T directus directus-sync diff          # plán změn do logu
     $COMPOSE exec -T directus directus-sync push          # schéma, role, oprávnění, Flows
     $COMPOSE exec -T directus node /directus/access/web-reader.mjs   # token „Web – čtení“
     $COMPOSE exec -T directus node /directus/seed/seed.mjs   # výchozí obsah jen do prázdného CMS
     $COMPOSE up -d --wait --remove-orphans                # zbytek kompozice
     # kontroly: /api/health, frontend HTTP 200, /server/health Directusu, běží všechny kontejnery,
     # backup-check.sh (zápis do R2)
     docker image prune -af                                # i staré tagy sha-… (zůstávají v GHCR)
     ```

  Secrets serveru (`SERVER_IP`, `SSH_PRIVATE_KEY`, `PRODUCTION_ENV`) a proměnná
  `SSH_HOST_FINGERPRINT` jsou v environment `production`, které smí použít jen větev `main` – workflow
  z jiné větve se k nim nedostane. Deploy i kontroly záloh se připojí jen k serveru s tímto otiskem
  klíče. Každý projekt má vlastní SSH klíč (v `authorized_keys` s volbou `restrict`).
- **Rollback:** ruční spuštění `deploy.yml` se starším commitem v parametru `ref`. Image podle `sha`
  zůstávají v GHCR a build je z cache. Migrace se automaticky nevracejí; v nouzi se obnoví dump
  z doby před nasazením (`backup/README.md`).
- **Dependabot** (`dependabot.yml`) jednou měsíčně otevře PR pro uv, npm, Docker, Docker Compose
  a GitHub Actions. Bezpečnostní opravy chodí hned, jen když jsou v nastavení repozitáře zapnuté
  Dependabot alerts a security updates (ze šablony se nepřenáší). Minor a patch aktualizace
  zmerguje `dependabot-auto-merge.yml` po zeleném CI; major verze a všechny akce GitHub Actions
  čekají na ruční review. Akce jsou připnuté na commit (SHA), Dependabot je posouvá i s komentářem
  verze. Merge přes `GITHUB_TOKEN` push workflow nespustí, takže job po merge spustí nasazení přes
  `workflow_dispatch` (jen s `PROJECT_SLUG`). Aby auto-merge počkal na testy, potřebuje repozitář
  ruleset s povinnými kontrolami:
  `make github-settings`.

---

## 7. Provoz

- **Paměť (`mem_limit` v `docker-compose.prod.yml`):** server má 16 GB RAM + 4 GB swap
  (`forpsi-proxy/server/setup-host.sh`) a sdílí ho víc webů ze šablony. Limity izolují kontejner,
  který se utrhne, aby nevzal paměť ostatním. Web s backendem má dohromady ~3,3 GB. Limity jsou
  výchozí odhad, po prvním nasazení je ověř přes `docker stats --no-stream`; když je kontejner
  trvale u limitu, limit se zvedne.

  | Kontejner | `mem_limit` |
  |---|---|
  | frontend | 512m |
  | backend | 512m |
  | directus | 1g |
  | postgres | 1g |
  | redis (`maxmemory 32mb`) | 64m |
  | backup | 256m |

- **Logy** zůstávají v Dockeru (rotace 3 × 10 MB z `forpsi-proxy/server/setup-host.sh`), agregátor
  na serveru není. Backend loguje přes `structlog`: lokálně barevně, jinak JSON na řádek
  (`docker logs <slug>_backend | jq`). Directus v produkci loguje JSON (`LOG_STYLE: raw`).
  Zálohy: `docker logs <slug>_backup`.
- **Sentry:** frontend (`SENTRY_DSN_FRONTEND`) a backend (`SENTRY_DSN_BACKEND`) posílají
  nezachycené výjimky. Prázdný DSN Sentry vypne.
- **Health endpointy:** frontend `/healthz`, backend `/api/health` (DB a Redis), Directus
  `/server/ping` (healthcheck kontejneru) a `/server/health` (DB, úložiště i přihlášení do SMTP
  Brevo – volá ho jen `deploy.sh` uvnitř kontejneru; zvenku na něj Caddy vrací 404, aby přes něj
  nešlo zahltit Brevo).

---

## 8. Nový web ze šablony

1. GitHub „Use this template“ → nový repozitář. V klonu spusť `make init BACKEND=yes` nebo
   `make init BACKEND=no` (potřebuje Docker) a změny commitni. V `.env` zvol `PROJECT_SLUG`,
   `SITE_DOMAIN` a `DB_HOST_PORT` (unikátní na serveru). V `backup/crontab` zvol hodinu zálohy, kterou
   nepoužívá jiný web, a podle ní posuň cron v `backup-check.yml`.
2. Vzhled a výchozí obsah klienta:
   - barva webu (`brand-*`, `on-brand`) ve `frontend/src/app/globals.css`, favicon
     `frontend/src/app/icon.svg`,
   - `cms/seed/content.mjs` a fotky a logo v `cms/seed/images/` (licence do `CREDITS.md`). Seed se
     nahraje při prvním nasazení do prázdného CMS, potom se obsah mění už jen v administraci,
   - název a barva administrace v `cms/directus-config/collections/settings.json`,
   - `BUSINESS_TYPE` ve `frontend/src/lib/structured-data.ts` podle oboru (typy schema.org, např.
     `Electrician`, `HomeAndConstructionBusiness`, `Store`) a odpovídající hodnota v testu a E2E.
3. DNS: `A`/`AAAA` pro `example.cz`, `www.example.cz` a `cms.example.cz` → IP serveru.
4. Externí služby: R2 bucket a token jen pro něj a klíče šifrování záloh `BACKUP_CRYPT_PASSWORD`
   a `BACKUP_CRYPT_SALT` (`openssl rand -base64 32`, každý zvlášť) – **hned je ulož do správce
   hesel**, bez nich zálohy nikdo neobnoví. Dále Brevo (ověření domény SPF/DKIM/DMARC; API klíč
   pro formuláře a SMTP login a klíč pro e-maily Directusu → `BREVO_SMTP_LOGIN`, `BREVO_SMTP_KEY`), projekty
   Sentry (FE, BE), widget Cloudflare Turnstile (hostname = doména webu, režim Managed) →
   `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`.
5. GitHub:
   - `make github-settings` (gh CLI, admin repozitáře) zapne „Allow auto-merge“, ruleset `main`
     s povinnými kontrolami z `tests.yml`, Dependabot alerts a security updates a založí environment
     `production`, které smí použít jen větev `main`. Nastavení repozitáře se ze šablony nepřenáší
     a bez rulesetu by Dependabot zmergoval PR dřív, než doběhnou testy.
   - vlastní SSH klíč projektu: `ssh-keygen -t ed25519 -N '' -f <slug>_deploy`, veřejnou část na
     server do `~deployer/.ssh/authorized_keys` jako `restrict ssh-ed25519 …`,
   - do environment `production` secrets `SERVER_IP`, `SSH_PRIVATE_KEY` (soukromá část klíče)
     a `PRODUCTION_ENV` (obsah `.env` s produkčními hodnotami podle `.env.example`,
     `SITE_ENV=production`, `ADMIN_EMAIL`/`ADMIN_PASSWORD`/`DIRECTUS_ADMIN_TOKEN` pro první start
     Directusu, `DIRECTUS_READ_TOKEN`) a proměnnou `SSH_HOST_FINGERPRINT`
     (`ssh-keyscan -t ecdsa <server> | ssh-keygen -lf -`, sloupec `SHA256:…`; akce appleboy
     vyjednávají klíč ECDSA, otisk ED25519 by neprošel),
   - proměnná repozitáře `PROJECT_SLUG`; teprve ta zapne build, nasazení a kontroly záloh.
6. První nasazení: push do `main`.
7. Po prvním nasazení: `make caddy-snippet` → PR do `forpsi-proxy` (`Caddyfile`, `Caddyfile.local`,
   síť `<slug>_edge` v jejím `docker-compose.yml`, tabulka projektů v README). Až po DNS, protože
   Caddy vystaví certifikát jen pro doménu, která už míří na server.
8. Přihlas se do Directusu jako admin a nastav si 2FA, změň heslo. Klientům zakládej uživatele
   s rolí **Editor**, ne Administrator. Ověř `docker stats` a první noční zálohu (`backup-check.yml`).

---

## Struktura repozitáře

```text
launchpad-web-template/
├── .github/                     # Dependabot, tests, build (GHCR), deploy, auto-merge, kontroly záloh
├── backend/                     # FastAPI: app/core, app/modules (forms, health), Alembic, testy – jen s backendem
├── frontend/                    # Next.js: src/app, components, features, lib, generated; e2e/ (Playwright)
├── cms/                         # Dockerfile Directusu, directus-config (stav z directus-sync), seed/ výchozí obsah
├── backup/                      # Zálohovací kontejner (crond, backup-*.sh), postup obnovy v README
├── postgres/init/               # Role a schémata při prvním startu (02-app.sh jen s backendem)
├── deploy/                      # deploy.sh, backup-restore-check.sh, Caddy snippety a jejich render
├── scripts/                     # e2e.sh, check-types.sh, github-settings.sh, init-project.sh (jen šablona)
├── Makefile                     # make help
├── docker-compose.yml           # Základ: služby, sítě edge / data / default, pojmenované volumes
├── docker-compose.override.yml  # Lokál: build ze zdrojáků, hot reload, Mailpit
├── docker-compose.prod.yml      # Produkce: restart, mem_limit, JSON logy Directusu
├── docker-compose.e2e.yml       # E2E: produkční image, Mailpit, vlastní Caddy
├── docker-compose.test.yml      # Testy backendu s dočasným Postgresem a Redisem – jen s backendem
├── .env.example                 # Všechny proměnné s komentáři
└── .env.e2e                     # Testovací hodnoty pro E2E a kontrolu typů (žádné skutečné secrety)
```
