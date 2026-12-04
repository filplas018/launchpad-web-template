import type { Article } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { fileUrl } from "./assets";
import { fetchItems } from "./client";
import { isValidSlug } from "./slug";

const COLLECTION = "articles";

// Seznamy polí jsou typované proti vygenerovaným typům – přejmenování pole v CMS bez
// přegenerování a úpravy frontendu skončí chybou TypeScriptu.
const SUMMARY_FIELDS = ["id", "title", "slug", "perex", "cover", "published_at"] as const satisfies readonly (keyof Article)[];
const DETAIL_FIELDS = [...SUMMARY_FIELDS, "content", "date_updated"] as const satisfies readonly (keyof Article)[];
const SITEMAP_FIELDS = ["slug", "published_at", "date_updated"] as const satisfies readonly (keyof Article)[];

type RawSummary = Pick<Article, (typeof SUMMARY_FIELDS)[number]>;
type RawDetail = Pick<Article, (typeof DETAIL_FIELDS)[number]>;

export type ArticleSummary = Omit<RawSummary, "cover"> & { coverUrl: string | null };
export type ArticleDetail = Omit<RawDetail, "cover"> & { coverUrl: string | null };
export type SitemapArticle = Pick<Article, (typeof SITEMAP_FIELDS)[number]>;

function publishedQuery(fields: readonly string[]): Record<string, string> {
  // Public role vidí jen publikované články; filtr je tu i tak, aby se na oprávnění nespoléhalo jen CMS.
  return {
    fields: fields.join(","),
    "filter[status][_eq]": "published",
    sort: "-published_at",
  };
}

function withCoverUrl<T extends { cover?: Article["cover"] }>(
  publicUrl: string,
  { cover, ...rest }: T,
): Omit<T, "cover"> & { coverUrl: string | null } {
  return { ...rest, coverUrl: fileUrl(publicUrl, cover) };
}

export async function getPublishedArticles(limit?: number): Promise<ArticleSummary[]> {
  const env = await getRuntimeEnv();
  const query = publishedQuery(SUMMARY_FIELDS);
  if (limit !== undefined) {
    query.limit = String(limit);
  }
  const items = await fetchItems<RawSummary>(env.DIRECTUS_INTERNAL_URL, COLLECTION, query);
  return items.map((item) => withCoverUrl(env.DIRECTUS_PUBLIC_URL, item));
}

export async function getArticleBySlug(slug: string): Promise<ArticleDetail | null> {
  if (!isValidSlug(slug)) {
    return null;
  }
  const env = await getRuntimeEnv();
  const items = await fetchItems<RawDetail>(env.DIRECTUS_INTERNAL_URL, COLLECTION, {
    ...publishedQuery(DETAIL_FIELDS),
    "filter[slug][_eq]": slug,
    limit: "1",
  });
  const [item] = items;
  return item ? withCoverUrl(env.DIRECTUS_PUBLIC_URL, item) : null;
}

export async function getSitemapArticles(): Promise<SitemapArticle[]> {
  const env = await getRuntimeEnv();
  // Sitemap může mít až 50 000 adres; -1 = bez limitu (výchozí limit Directusu je 100)
  return fetchItems<SitemapArticle>(env.DIRECTUS_INTERNAL_URL, COLLECTION, {
    ...publishedQuery(SITEMAP_FIELDS),
    limit: "-1",
  });
}
