import { beforeEach, describe, expect, it, vi } from "vitest";

import { getSiteSettings, type SiteSettings } from "./directus/settings";

vi.mock("./runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({ SITE_URL: "https://example.cz" })),
}));

vi.mock("./directus/settings", () => ({ getSiteSettings: vi.fn() }));

const { pageMetadata } = await import("./page-metadata");
const getSiteSettingsMock = vi.mocked(getSiteSettings);

beforeEach(() => {
  getSiteSettingsMock.mockReset();
  getSiteSettingsMock.mockResolvedValue({
    site_name: "Launchpad",
    seo_description: "Výchozí popis webu",
    og_image: "https://cms.example.cz/assets/og",
  } as SiteSettings);
});

describe("pageMetadata", () => {
  it("kanonickou URL sestaví z runtime SITE_URL a název, popis a obrázek převezme z Nastavení webu", async () => {
    const metadata = await pageMetadata({ path: "/kontakt", title: "Kontakt" });

    expect(metadata.title).toBe("Kontakt | Launchpad");
    expect(metadata.alternates?.canonical).toBe("https://example.cz/kontakt");
    expect(metadata.description).toBe("Výchozí popis webu");
    expect(metadata.openGraph?.images).toEqual([{ url: "https://cms.example.cz/assets/og" }]);
  });

  it("vlastní popis, obrázek a datum stránky mají přednost před výchozími z CMS", async () => {
    const metadata = await pageMetadata({
      path: "/blog/clanek",
      title: "Článek",
      description: "Perex článku",
      image: "https://cms.example.cz/assets/cover",
      publishedTime: "2026-05-01T00:00:00Z",
    });

    expect(metadata.description).toBe("Perex článku");
    expect(metadata.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-05-01T00:00:00Z",
      images: [{ url: "https://cms.example.cz/assets/cover" }],
    });
  });
});
