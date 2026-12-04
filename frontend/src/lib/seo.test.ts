import { describe, expect, it } from "vitest";

import { buildMetadata } from "./seo";

const SITE = {
  siteUrl: "https://example.cz",
  siteName: "Launchpad",
  defaultDescription: "Služby pro malé firmy",
};

describe("buildMetadata", () => {
  it("úvodní stránka: název webu z CMS, výchozí popis, canonical na SITE_URL a karta summary", () => {
    const metadata = buildMetadata({ ...SITE, path: "/" });

    expect(metadata.title).toBe("Launchpad");
    expect(metadata.description).toBe("Služby pro malé firmy");
    expect(metadata.alternates?.canonical).toBe("https://example.cz/");
    expect(metadata.metadataBase).toEqual(new URL("https://example.cz"));
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      url: "https://example.cz/",
      title: "Launchpad",
      siteName: "Launchpad",
      locale: "cs_CZ",
    });
    expect(metadata.openGraph?.images).toBeUndefined();
    expect(metadata.twitter).toMatchObject({ card: "summary", title: "Launchpad", description: "Služby pro malé firmy" });
  });

  it("článek: titulek s názvem webu, vlastní obrázek, datum publikace a velká Twitter karta", () => {
    const metadata = buildMetadata({
      ...SITE,
      defaultImage: "https://cms.example.cz/assets/og",
      path: "/blog/prvni-clanek",
      title: "První článek",
      description: "Perex",
      image: "https://cms.example.cz/assets/abc",
      publishedTime: "2026-01-01T00:00:00Z",
    });

    expect(metadata.title).toBe("První článek | Launchpad");
    expect(metadata.alternates?.canonical).toBe("https://example.cz/blog/prvni-clanek");
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-01-01T00:00:00Z",
      description: "Perex",
      images: [{ url: "https://cms.example.cz/assets/abc" }],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      images: [{ url: "https://cms.example.cz/assets/abc" }],
    });
  });

  it("stránka bez vlastního popisu a obrázku převezme výchozí popis a obrázek webu z CMS", () => {
    const metadata = buildMetadata({
      ...SITE,
      defaultImage: "https://cms.example.cz/assets/og",
      path: "/blog/x",
      title: "X",
      description: null,
      image: null,
    });

    expect(metadata.description).toBe("Služby pro malé firmy");
    expect(metadata.openGraph?.images).toEqual([{ url: "https://cms.example.cz/assets/og" }]);
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("bez popisu stránky i webu popis vynechá (žádný prázdný řetězec v <meta>)", () => {
    const metadata = buildMetadata({ ...SITE, defaultDescription: "", path: "/", description: "" });

    expect(metadata.description).toBeUndefined();
    expect(metadata.openGraph?.description).toBeUndefined();
  });
});
