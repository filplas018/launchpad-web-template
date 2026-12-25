---
name: directus-schema
description: Použij, když měníš schéma nebo konfiguraci Directusu (kolekce, pole, relace, role, oprávnění, Flows, presety, nastavení administrace) nebo výchozí obsah v cms/seed. Popisuje directus-sync, generování typů a co zkontrolovat v diffu.
---

# Změna schématu Directusu

Stav Directusu je v gitu v `cms/directus-config/` (directus-sync): `snapshot/` (kolekce, pole, relace)
a `collections/` (role, policies, oprávnění, Flows, presety, nastavení…). Zdroj pravdy je **lokální**
Directus. Na produkci se schéma v administraci nemění – další nasazení (`directus-sync push`
v `deploy/deploy.sh`) by změnu přepsalo.

## Postup

1. `make up` (lokální stack běží, Directus na `https://cms.<SITE_DOMAIN>`).
2. Změna:
   - v administraci, pak `make cms-pull` (stav Directusu → `cms/directus-config/`), **nebo**
   - ručně v JSON pod `cms/directus-config/`, pak `make cms-push` (soubory → Directus).
3. `git diff cms/directus-config/` – projdi celý diff (níže).
4. `make types` → `frontend/src/generated/directus.ts`. Typy se nepíší ručně; CI job
   `Vygenerované typy aktuální` selže, když neodpovídají `cms/`.
5. Úprava kódu ve `frontend/src/lib/directus/` a komponentách, testy (skill `quality-gate`).
6. Nová kolekce s obsahem webu → přidej ji do `options.collections` Flow „Revalidace frontendu“
   (`collections/flows.json`) a fetch ve frontendu otaguj názvem kolekce (`next: { tags: [...] }`
   v `src/lib/directus/`), jinak se web po úpravě v CMS neobnoví (README kap. 2).
7. Jeden commit: `cms/directus-config/` + `frontend/src/generated/` + kód.

## Co hlídat v diffu

- **Oprávnění** (`permissions.json`, `policies.json`):
  - veřejná policy (`_sync_default_public_policy`) smí číst jen soubory `image/*` a `video/*`. Obsah,
    koncepty a nastavení čte frontend tokenem uživatele „Web – čtení“ (`DIRECTUS_READ_TOKEN`);
  - nová kolekce → oprávnění pro policy „Web – čtení obsahu“ (`_sync_web_reader_policy`, jen `read`;
    má-li kolekce `status`, filtr na publikované jako u ostatních kolekcí) a pro „Editor – obsah webu“
    (`_sync_editor_policy`, obsah bez systémových kolekcí);
  - nic nového pro veřejnou roli bez výslovného důvodu.
- **Šum z `cms-pull`:** pull občas jen přeřadí položky v `permissions.json`, `policies.json`,
  `roles.json`. Diff, který mění jen pořadí, vrať (`git checkout -- <soubor>`), ať commit obsahuje jen
  skutečnou změnu.
- **Smazání pole nebo kolekce** smaže i data na produkci při dalším nasazení. Nejdřív ověř, že obsah
  není potřeba; zálohu udělá deploy, ale obnova je ruční (`backup/README.md`).
- **Image presety** (`settings.json`, `web-<šířka>`) musí sedět s
  `frontend/src/lib/directus/image-presets.ts`.

## Výchozí obsah (seed)

- `cms/seed/content.mjs` + obrázky v `cms/seed/images/` (licence do `CREDITS.md`).
- Seed (`make cms-seed`, `make up`, E2E, deploy) zapíše obsah **jen do prázdného CMS** – jakmile existuje
  singleton `site_settings`, nic nedělá. Na produkci po prvním nasazení už seed nic nezmění; obsah se
  pak mění jen v administraci.
- Seed lokálně znovu: `docker compose down -v && make up` – **smaže lokální databázi a média**
  (volumes). Zeptej se, má-li uživatel v lokálním CMS rozdělanou práci.
- Nové pole v seedu → odpovídající pole ve schématu dřív (seed běží po `directus-sync push`).
- Texty, které čtou E2E testy, drž v seedu a testech stejné. Publikovaný banner nebo jiný globální
  prvek v seedu se ukáže v E2E na každé stránce.

## Nedělej

- Neměň schéma na produkci v administraci.
- Neupravuj `frontend/src/generated/` ručně.
- Necommituj `make cms-pull` z jiného než lokálního Directusu.
