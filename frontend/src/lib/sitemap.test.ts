import { describe, expect, it } from "vitest";

import { buildSitemap } from "./sitemap";

describe("buildSitemap", () => {
  it("obsahuje stránky z CMS včetně úvodní, služby a články s datem poslední změny", () => {
    const sitemap = buildSitemap("https://example.cz", {
      pages: [{ permalink: "/" }, { permalink: "/sluzby" }, { permalink: "/o-nas/tym" }],
      services: [{ slug: "konzultace" }],
      articles: [
        { slug: "upraveny", published_at: "2026-01-01T00:00:00Z", date_updated: "2026-02-01T00:00:00Z" },
        { slug: "novy", published_at: "2026-03-01T00:00:00Z", date_updated: null },
        { slug: "bez-data", published_at: null },
      ],
    });

    expect(sitemap).toEqual([
      { url: "https://example.cz/" },
      { url: "https://example.cz/sluzby" },
      { url: "https://example.cz/o-nas/tym" },
      { url: "https://example.cz/sluzby/konzultace" },
      { url: "https://example.cz/blog/upraveny", lastModified: "2026-02-01T00:00:00Z" },
      { url: "https://example.cz/blog/novy", lastModified: "2026-03-01T00:00:00Z" },
      { url: "https://example.cz/blog/bez-data" },
    ]);
  });

  it("bez obsahu v CMS je sitemap prázdná – žádné pevně dané stránky", () => {
    expect(buildSitemap("https://example.cz", { pages: [], services: [], articles: [] })).toEqual([]);
  });
});
