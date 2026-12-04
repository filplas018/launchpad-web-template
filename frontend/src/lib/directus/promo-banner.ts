import type { PromoBanner } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { withImageUrls, type WithImageUrls } from "./assets";
import { fetchItems } from "./client";

const COLLECTION = "promo_banners";

const FIELDS = [
  "id",
  "title",
  "text",
  "image",
  "button_label",
  "button_url",
  "layout",
  "theme",
  "date_start",
  "date_end",
  "delay",
  "dismiss_days",
] as const satisfies readonly (keyof PromoBanner)[];

type RawBanner = Pick<PromoBanner, (typeof FIELDS)[number]>;
type Schedule = Pick<RawBanner, "date_start" | "date_end">;

export type PromoBannerItem = WithImageUrls<Omit<RawBanner, keyof Schedule>, "image">;

/** Běží termín banneru? Prázdné Od/Do = bez omezení z té strany. */
export function isScheduled({ date_start, date_end }: Schedule, now: Date): boolean {
  const time = now.getTime();
  return (!date_start || Date.parse(date_start) <= time) && (!date_end || time < Date.parse(date_end));
}

// Banner přes stránku (Obsah → Bannery). Zobrazí se nejvýš jeden: první zveřejněný v pořadí
// z administrace, kterému právě běží termín. Termín se vyhodnocuje při každém vykreslení (stránky jsou
// dynamické) – odpověď Directusu je v cache a začátek ani konec termínu ji neobnoví.
export async function getActivePromoBanner(now: Date): Promise<PromoBannerItem | null> {
  const env = await getRuntimeEnv();
  const items = await fetchItems<RawBanner>(env.DIRECTUS_INTERNAL_URL, COLLECTION, {
    fields: FIELDS.join(","),
    "filter[status][_eq]": "published",
    sort: "sort,id",
    limit: "-1",
  });
  const active = items.find((item) => isScheduled(item, now));
  if (!active) {
    return null;
  }
  const { date_start: _start, date_end: _end, ...banner } = active;
  return withImageUrls(env.DIRECTUS_PUBLIC_URL, banner, ["image"]);
}
