import type { MetadataRoute } from "next";

import type { SitemapArticle } from "./directus/articles";

export type SitemapContent = {
  /** Stránky z CMS (včetně úvodní „/“). */
  pages: { permalink: string }[];
  services: { slug: string }[];
  articles: SitemapArticle[];
};

export function buildSitemap(siteUrl: string, { pages, services, articles }: SitemapContent): MetadataRoute.Sitemap {
  const entry = (path: string) => ({ url: new URL(path, siteUrl).toString() });
  const articleEntries = articles.map((article) => {
    const lastModified = article.date_updated ?? article.published_at;
    return { ...entry(`/blog/${article.slug}`), ...(lastModified ? { lastModified } : {}) };
  });
  return [
    ...pages.map((page) => entry(page.permalink)),
    ...services.map((service) => entry(`/sluzby/${service.slug}`)),
    ...articleEntries,
  ];
}
