// Výchozí obsah webu do PRÁZDNÉHO Directusu: nahraje obrázky z cms/seed/images a vytvoří stránky
// (s bloky), menu i kolekce z content.mjs. Běží uvnitř kontejneru Directusu (Node, REST API):
//
//   make cms-seed  →  docker compose exec -T directus node /directus/seed/seed.mjs
//
// Volá ho i make up, scripts/e2e.sh a deploy/deploy.sh. Spouští se opakovaně, ale obsah zapíše jen
// jednou: když už existuje Nastavení webu (singleton site_settings), nic nedělá – úpravy klienta
// v administraci se tak nikdy nepřepíšou. Do té doby plní jen prázdné kolekce, takže běh přerušený
// v půlce jde bezpečně zopakovat. Schéma (kolekce, pole) musí být aplikované předem
// (directus-sync push).
import { readdir, readFile } from "node:fs/promises";
import { extname } from "node:path";

import { collections, singletons } from "./content.mjs";

const DIRECTUS_URL = "http://127.0.0.1:8055";
const TOKEN = process.env.DIRECTUS_ADMIN_TOKEN;
const IMAGES_DIR = new URL("./images/", import.meta.url);
const MIME_TYPES = { ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
// "#<kolekce>:<hodnota>" v obsahu = ID položky už vytvořené kolekce podle tohoto pole
const REFERENCE_KEYS = { locations: "name", pages: "permalink" };
const REFERENCE = new RegExp(`^#(${Object.keys(REFERENCE_KEYS).join("|")}):`);

if (!TOKEN) {
  console.error("Chybí DIRECTUS_ADMIN_TOKEN.");
  process.exit(1);
}

async function api(method, path, body) {
  const isForm = body instanceof FormData;
  const response = await fetch(`${DIRECTUS_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${method} ${path} → HTTP ${response.status}: ${text}`);
  }
  return text ? JSON.parse(text).data : null;
}

// Prázdný singleton vrací Directus jako { id: null }. Nastavení webu se zapisuje až nakonec, takže
// jeho existence = seed jednou doběhl a dál už se nic nezapisuje (ani do kolekcí, které klient vyprázdnil).
const settings = await api("GET", "/items/site_settings?fields=id");
if (settings?.id != null) {
  console.log("Obsah webu už v Directusu je – seed přeskočen.");
  process.exit(0);
}

// Kolekce, ve které už něco je, se přeskočí: opakované spuštění po chybě v půlce pokračuje tam, kde
// skončilo (bez duplicit a bez pádu na unikátních adresách), a web nasazený ze starší šablony
// (např. s vlastními články) dostane jen to, co mu chybí.
const pending = {};
for (const [collection, items] of Object.entries(collections)) {
  const [existing] = await api("GET", `/items/${collection}?fields=id&limit=1`);
  if (existing) {
    console.log(`${collection}: už obsahuje položky – přeskočeno`);
  } else {
    pending[collection] = items;
  }
}

// --- Obrázky ("@klíč" → ID souboru) -------------------------------------------------------------
const referenced = new Set();
JSON.stringify({ singletons, pending }, (_key, value) => {
  if (typeof value === "string" && value.startsWith("@")) referenced.add(value.slice(1));
  return value;
});

const available = await readdir(IMAGES_DIR);
const imageFiles = new Map();
for (const key of [...referenced].sort()) {
  // Soubor nahraný předchozím (nedokončeným) během se použije znovu
  const [uploaded] = await api("GET", `/files?filter[title][_eq]=${encodeURIComponent(key)}&fields=id&limit=1`);
  if (uploaded) {
    imageFiles.set(key, uploaded.id);
    continue;
  }
  const fileName = available.find((name) => name.replace(/\.[^.]+$/, "") === key);
  if (!fileName) throw new Error(`Obrázek @${key} chybí v cms/seed/images/`);
  const form = new FormData();
  form.append("title", key);
  const type = MIME_TYPES[extname(fileName)];
  form.append("file", new Blob([await readFile(new URL(fileName, IMAGES_DIR))], { type }), fileName);
  const file = await api("POST", "/files", form);
  imageFiles.set(key, file.id);
  console.log(`obrázek ${fileName}`);
}

// --- Odkazy na obrázky a na položky ------------------------------------------------------------------
const createdIds = new Map(); // "pages:/kontakt" → 3

// Přeskočené kolekce: odkazy vedou na položky, které v nich už jsou
for (const [collection, key] of Object.entries(REFERENCE_KEYS)) {
  if (!(collection in pending)) {
    for (const item of await api("GET", `/items/${collection}?fields=id,${key}&limit=-1`)) {
      createdIds.set(`${collection}:${item[key]}`, item.id);
    }
  }
}

function resolve(value) {
  return JSON.parse(
    JSON.stringify(value, (_key, item) => {
      if (typeof item !== "string") return item;
      if (item.startsWith("@")) return imageFiles.get(item.slice(1));
      if (REFERENCE.test(item)) {
        const id = createdIds.get(item.slice(1));
        if (id !== undefined) return id;
        const collection = item.slice(1).split(":")[0];
        // Chyba v content.mjs (překlep, špatné pořadí) – kolekce se právě vytvořila bez té položky
        if (collection in pending) {
          throw new Error(`Odkaz ${item} nevede na žádnou vytvořenou položku (pořadí v content.mjs?)`);
        }
        // Položku v už existující kolekci klient smazal nebo přejmenoval – vazba zůstane prázdná
        console.warn(`Odkaz ${item} v Directusu nenalezen – vazba zůstane prázdná`);
        return null;
      }
      return item;
    }),
  );
}

// Bloky stránky dostanou pořadí (pages_blocks.sort) – bez něj je pořadí neurčené a úprava bloku
// v administraci by ho mohla přesunout jinam na stránce
function withBlockOrder(collection, items) {
  if (collection !== "pages") return items;
  return items.map((page) => ({ ...page, blocks: page.blocks?.map((block, index) => ({ ...block, sort: index + 1 })) }));
}

// --- Kolekce v pořadí z content.mjs (stránky po provozovnách, menu po stránkách) ------------------------
for (const [collection, items] of Object.entries(pending)) {
  const created = await api("POST", `/items/${collection}`, resolve(withBlockOrder(collection, items)));
  const key = REFERENCE_KEYS[collection];
  if (key) {
    for (const item of created) createdIds.set(`${collection}:${item[key]}`, item.id);
  }
  console.log(`${collection}: ${items.length} položek`);
}

// site_settings až nakonec – jeho existence značí dokončený seed (viz kontrola výše)
for (const [collection, item] of Object.entries(singletons)) {
  await api("PATCH", `/items/${collection}`, resolve(item));
  console.log(`${collection}: vyplněno`);
}
console.log("Seed hotový.");
