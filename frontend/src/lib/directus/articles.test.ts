import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { getArticleBySlug, getPublishedArticles, getSitemapArticles } = await import("./articles");
const fetchItemsMock = vi.mocked(fetchItems);

const PUBLISHED = { "filter[status][_eq]": "published", sort: "-published_at" };

beforeEach(() => {
  fetchItemsMock.mockReset();
});

describe("getPublishedArticles", () => {
  it("načte publikované články od nejnovějšího a z ID obálky sestaví veřejnou URL", async () => {
    fetchItemsMock.mockResolvedValue([
      { id: 1, title: "A", slug: "a", perex: null, cover: "file-1", published_at: "2026-01-01" },
      { id: 2, title: "B", slug: "b", perex: null, cover: null, published_at: null },
    ]);

    const articles = await getPublishedArticles(3);

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "articles", {
      ...PUBLISHED,
      fields: "id,title,slug,perex,cover,published_at",
      limit: "3",
    });
    expect(articles).toEqual([
      { id: 1, title: "A", slug: "a", perex: null, coverUrl: "https://cms.example.cz/assets/file-1", published_at: "2026-01-01" },
      { id: 2, title: "B", slug: "b", perex: null, coverUrl: null, published_at: null },
    ]);
  });

  it("bez limitu nechá výchozí stránkování Directusu", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await getPublishedArticles();

    expect(fetchItemsMock.mock.calls[0]?.[2]).not.toHaveProperty("limit");
  });
});

describe("getArticleBySlug", () => {
  it("hledá publikovaný článek podle slugu; rozbalenou obálku převede na URL", async () => {
    fetchItemsMock.mockResolvedValue([{ id: 7, slug: "muj-clanek", title: "Můj článek", cover: { id: "file-7" } }]);

    const article = await getArticleBySlug("muj-clanek");

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "articles", {
      ...PUBLISHED,
      fields: "id,title,slug,perex,cover,published_at,content,date_updated",
      "filter[slug][_eq]": "muj-clanek",
      limit: "1",
    });
    expect(article).toEqual({ id: 7, slug: "muj-clanek", title: "Můj článek", coverUrl: "https://cms.example.cz/assets/file-7" });
  });

  it("neexistující článek → null", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await expect(getArticleBySlug("neexistuje")).resolves.toBeNull();
  });

  it("neplatný slug vůbec nedotazuje CMS", async () => {
    await expect(getArticleBySlug("../../users")).resolves.toBeNull();
    expect(fetchItemsMock).not.toHaveBeenCalled();
  });
});

describe("getSitemapArticles", () => {
  it("načte všechny publikované články jen s poli pro sitemap", async () => {
    fetchItemsMock.mockResolvedValue([{ slug: "a", published_at: null, date_updated: null }]);

    await expect(getSitemapArticles()).resolves.toEqual([{ slug: "a", published_at: null, date_updated: null }]);
    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "articles", {
      ...PUBLISHED,
      fields: "slug,published_at,date_updated",
      limit: "-1",
    });
  });
});
