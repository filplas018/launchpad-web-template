import { describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { getLocations } = await import("./collections");
const fetchItemsMock = vi.mocked(fetchItems);

describe("getLocations", () => {
  it("načte všechny provozovny bez filtru stavu v pořadí z administrace", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await expect(getLocations()).resolves.toEqual([]);
    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "locations", {
      fields: "id,name,street,city,map_url,phone,email,opening_hours,note,cta_title,cta_text,cta_label,cta_url",
      sort: "sort,id",
      limit: "-1",
    });
  });
});
