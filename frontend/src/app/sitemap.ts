import type { MetadataRoute } from "next";

import { getSitemapArticles } from "@/lib/directus/articles";
import { getPagePermalinks } from "@/lib/directus/pages";
import { getServices } from "@/lib/directus/services";
import { getRuntimeEnv } from "@/lib/runtime-env";
import { buildSitemap } from "@/lib/sitemap";

// Dynamická (connection() v getRuntimeEnv), data z Directusu v cache s tagy kolekcí – revalidace
// z Directus Flow obnoví sitemap spolu s obsahem.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ SITE_URL }, pages, services, articles] = await Promise.all([
    getRuntimeEnv(),
    getPagePermalinks(),
    getServices(),
    getSitemapArticles(),
  ]);
  return buildSitemap(SITE_URL, { pages, services, articles });
}
