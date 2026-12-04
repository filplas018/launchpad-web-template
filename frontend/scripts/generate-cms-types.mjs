// Vygeneruje src/generated/directus.ts z běžícího Directusu (directus-sdk-typegen).
// Generátor čte schéma přes /collections, /fields a /relations – potřebuje token administrátora.
//
//   DIRECTUS_URL=http://launchpad_directus:8055 DIRECTUS_TOKEN=<admin token> npm run types:cms
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { generateDirectusTypes } from "directus-sdk-typegen";

const OUTPUT = fileURLToPath(new URL("../src/generated/directus.ts", import.meta.url));
const HEADER = "// Vygenerováno `npm run types:cms` (directus-sdk-typegen) – neupravujte ručně.\n\n";

const directusUrl = process.env.DIRECTUS_URL?.replace(/\/+$/, "");
const directusToken = process.env.DIRECTUS_TOKEN;

if (!directusUrl || !directusToken) {
  console.error("Nastavte DIRECTUS_URL a DIRECTUS_TOKEN (statický token administrátora).");
  process.exit(1);
}

// Directus vrací pole a kolekce v pořadí vzniku v databázi – lokální instance vývojáře a čistá
// instance po directus-sync push (CI) by daly jiné pořadí a kontrola typů by hlásila falešný rozdíl.
// Odpovědi se proto před generátorem seřadí: kolekce a relace podle názvu, pole podle pořadí
// v administraci (meta.sort, je součástí stavu v cms/) a názvu.
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorters = {
  "/collections": (a, b) => byName(a.collection, b.collection),
  "/fields": (a, b) =>
    byName(a.collection, b.collection) ||
    (a.meta?.sort ?? Number.MAX_SAFE_INTEGER) - (b.meta?.sort ?? Number.MAX_SAFE_INTEGER) ||
    byName(a.field, b.field),
  "/relations": (a, b) => byName(a.collection, b.collection) || byName(a.field, b.field),
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const response = await originalFetch(input, init);
  const sorter = sorters[new URL(String(input)).pathname];
  if (!sorter || !response.ok) return response;
  const body = await response.json();
  body.data.sort(sorter);
  return Response.json(body, { status: response.status });
};

const output = await generateDirectusTypes({ outputPath: "", directusUrl, directusToken });
writeFileSync(OUTPUT, `${HEADER}${output.trimEnd()}\n`);
console.log(`Typy CMS zapsány do ${OUTPUT}`);
