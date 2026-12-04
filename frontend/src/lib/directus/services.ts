import type { Service } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { withImageUrls, type WithImageUrls } from "./assets";
import { fetchItems } from "./client";
import { isValidSlug } from "./slug";

const COLLECTION = "services";

const SUMMARY_FIELDS = ["id", "title", "slug", "icon", "summary", "image"] as const satisfies readonly (keyof Service)[];
const DETAIL_FIELDS = [
  ...SUMMARY_FIELDS,
  "intro",
  "content",
  "highlights",
  "seo_description",
] as const satisfies readonly (keyof Service)[];

type RawSummary = Pick<Service, (typeof SUMMARY_FIELDS)[number]>;
type RawDetail = Pick<Service, (typeof DETAIL_FIELDS)[number]>;

export type ServiceSummary = WithImageUrls<RawSummary, "image">;
export type ServiceDetail = WithImageUrls<RawDetail, "image">;
export type ServiceIconName = NonNullable<Service["icon"]>;

// Public role vidí jen publikované služby; filtr je tu i tak, aby se na oprávnění nespoléhalo jen CMS.
// Pořadí určuje klient přetažením v administraci (sort).
function publishedQuery(fields: readonly string[]): Record<string, string> {
  return { fields: fields.join(","), "filter[status][_eq]": "published", sort: "sort,id", limit: "-1" };
}

export async function getServices(): Promise<ServiceSummary[]> {
  const env = await getRuntimeEnv();
  const items = await fetchItems<RawSummary>(env.DIRECTUS_INTERNAL_URL, COLLECTION, publishedQuery(SUMMARY_FIELDS));
  return items.map((item) => withImageUrls(env.DIRECTUS_PUBLIC_URL, item, ["image"]));
}

export async function getServiceBySlug(slug: string): Promise<ServiceDetail | null> {
  if (!isValidSlug(slug)) {
    return null;
  }
  const env = await getRuntimeEnv();
  const [item] = await fetchItems<RawDetail>(env.DIRECTUS_INTERNAL_URL, COLLECTION, {
    ...publishedQuery(DETAIL_FIELDS),
    "filter[slug][_eq]": slug,
    limit: "1",
  });
  return item ? withImageUrls(env.DIRECTUS_PUBLIC_URL, item, ["image"]) : null;
}
