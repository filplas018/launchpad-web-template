import type { Location } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { fetchItems } from "./client";

export type LocationItem = Omit<Location, "sort">;

/** Pole provozovny pro karty a kontakty (blok Provozovny, karta u textu a u formuláře, patička). */
export const LOCATION_FIELDS = [
  "id",
  "name",
  "street",
  "city",
  "map_url",
  "phone",
  "email",
  "opening_hours",
  "note",
  "cta_title",
  "cta_text",
  "cta_label",
  "cta_url",
] as const satisfies readonly (keyof LocationItem)[];

// Provozovny (Obsah → Provozovny) nemají stav – zobrazují se všechny v pořadí z administrace (sort).
export async function getLocations(): Promise<LocationItem[]> {
  const env = await getRuntimeEnv();
  return fetchItems<LocationItem>(env.DIRECTUS_INTERNAL_URL, "locations", {
    fields: LOCATION_FIELDS.join(","),
    sort: "sort,id",
    limit: "-1",
  });
}
