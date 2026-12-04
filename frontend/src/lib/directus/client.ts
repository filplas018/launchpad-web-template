import { getEnv } from "../env";

export type DirectusQuery = Record<string, string>;

export class DirectusRequestError extends Error {
  constructor(
    readonly collection: string,
    readonly status: number,
  ) {
    super(`Directus vrátil HTTP ${status} pro kolekci "${collection}"`);
    this.name = "DirectusRequestError";
  }
}

// Čte data kolekce přes REST API tokenem uživatele „Web – čtení“ (DIRECTUS_READ_TOKEN; jeho role
// vidí jen publikované položky, veřejná role jen obrázky a videa).
// Odpověď se ukládá do datové cache Next.js s tagem kolekce – Directus Flow ji po změně
// invaliduje přes /internal/revalidate (revalidateTag(<kolekce>)). Dotaz, který čte i vnořené
// kolekce (stránka s bloky), předá jejich tagy v `tags`, aby ho obnovila změna kterékoliv z nich.
async function fetchData<T>(baseUrl: string, collection: string, query: DirectusQuery, tags?: string[]): Promise<T> {
  const params = new URLSearchParams(query);
  const response = await fetch(`${baseUrl}/items/${collection}?${params.toString()}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${getEnv().DIRECTUS_READ_TOKEN}` },
    cache: "force-cache",
    next: { tags: tags ?? [collection] },
  });
  if (!response.ok) {
    throw new DirectusRequestError(collection, response.status);
  }
  const body = (await response.json()) as { data: T };
  return body.data;
}

export async function fetchItems<T>(
  baseUrl: string,
  collection: string,
  query: DirectusQuery,
  tags?: string[],
): Promise<T[]> {
  return fetchData<T[]>(baseUrl, collection, query, tags);
}

// Singleton (nastavení webu, texty stránek). Dokud ho v administraci nikdo neuložil, Directus vrací
// výchozí hodnoty s `id: null` – to znamená „obsah chybí“, ne prázdné texty.
export async function fetchSingleton<T extends { id: number }>(
  baseUrl: string,
  collection: string,
  query: DirectusQuery,
  tags?: string[],
): Promise<T | null> {
  const data = await fetchData<T | { id: null }>(baseUrl, collection, query, tags);
  return data.id === null ? null : (data as T);
}
