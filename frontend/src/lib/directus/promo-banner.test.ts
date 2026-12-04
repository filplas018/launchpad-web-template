import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { getActivePromoBanner, isScheduled } = await import("./promo-banner");
const fetchItemsMock = vi.mocked(fetchItems);

const NOW = new Date("2026-12-01T10:00:00Z");

function banner(id: number, date_start: string | null = null, date_end: string | null = null) {
  return {
    id,
    title: `Banner ${id}`,
    text: null,
    image: null,
    button_label: null,
    button_url: null,
    layout: "stacked",
    theme: "light",
    date_start,
    date_end,
    delay: 2,
    dismiss_days: 7,
  };
}

beforeEach(() => {
  fetchItemsMock.mockReset();
});

describe("isScheduled", () => {
  it("bez termínu běží pořád", () => {
    expect(isScheduled({ date_start: null, date_end: null }, NOW)).toBe(true);
  });

  it("Od je včetně, Do už ne", () => {
    expect(isScheduled({ date_start: "2026-12-01T10:00:00Z", date_end: null }, NOW)).toBe(true);
    expect(isScheduled({ date_start: "2026-12-01T10:00:01Z", date_end: null }, NOW)).toBe(false);
    expect(isScheduled({ date_start: null, date_end: "2026-12-01T10:00:01Z" }, NOW)).toBe(true);
    expect(isScheduled({ date_start: null, date_end: "2026-12-01T10:00:00Z" }, NOW)).toBe(false);
  });
});

describe("getActivePromoBanner", () => {
  it("načte zveřejněné bannery v pořadí z administrace", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await expect(getActivePromoBanner(NOW)).resolves.toBeNull();
    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "promo_banners", {
      fields: "id,title,text,image,button_label,button_url,layout,theme,date_start,date_end,delay,dismiss_days",
      "filter[status][_eq]": "published",
      sort: "sort,id",
      limit: "-1",
    });
  });

  it("vrátí první banner, kterému běží termín, s URL obrázku a bez termínu", async () => {
    fetchItemsMock.mockResolvedValue([
      banner(1, null, "2026-11-30T23:00:00Z"),
      banner(2, "2026-12-24T00:00:00Z"),
      { ...banner(3, "2026-11-20T00:00:00Z", "2026-12-31T00:00:00Z"), image: "file-3" },
      banner(4),
    ]);

    await expect(getActivePromoBanner(NOW)).resolves.toEqual({
      id: 3,
      title: "Banner 3",
      text: null,
      image: "https://cms.example.cz/assets/file-3",
      button_label: null,
      button_url: null,
      layout: "stacked",
      theme: "light",
      delay: 2,
      dismiss_days: 7,
    });
  });

  it("bez banneru v termínu vrátí null", async () => {
    fetchItemsMock.mockResolvedValue([banner(1, null, "2026-11-30T23:00:00Z")]);

    await expect(getActivePromoBanner(NOW)).resolves.toBeNull();
  });
});
