import { describe, expect, it, vi } from "vitest";

import { DirectusRequestError, fetchItems, fetchSingleton } from "./client";

vi.mock("../env", () => ({ getEnv: () => ({ DIRECTUS_READ_TOKEN: "r".repeat(32) }) }));

const HEADERS = { Accept: "application/json", Authorization: `Bearer ${"r".repeat(32)}` };

describe("fetchItems", () => {
  it("čte kolekci tokenem jen pro čtení, s datovou cache a tagem kolekce", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: [{ id: 1 }] }));
    vi.stubGlobal("fetch", fetchMock);

    const items = await fetchItems("http://acme_directus:8055", "articles", { fields: "id", sort: "-published_at" });

    expect(items).toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "http://acme_directus:8055/items/articles?fields=id&sort=-published_at",
      { headers: HEADERS, cache: "force-cache", next: { tags: ["articles"] } },
    );
  });

  it("dotaz přes vnořené kolekce dostane jejich tagy místo tagu kolekce", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchItems("http://acme_directus:8055", "menu_items", { fields: "id" }, ["menu_items", "pages"]);

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055/items/menu_items?fields=id", {
      headers: HEADERS,
      cache: "force-cache",
      next: { tags: ["menu_items", "pages"] },
    });
  });

  it("chybová odpověď CMS vyhodí DirectusRequestError se stavem", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("forbidden", { status: 403 })));

    const error = await fetchItems("http://cms", "articles", {}).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DirectusRequestError);
    expect(error).toMatchObject({ collection: "articles", status: 403 });
  });
});

describe("fetchSingleton", () => {
  it("vrátí uložený singleton; čte ho se stejnou cache a tagem kolekce", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: { id: 1, site_name: "Launchpad" } }));
    vi.stubGlobal("fetch", fetchMock);

    const settings = await fetchSingleton("http://acme_directus:8055", "site_settings", { fields: "*" });

    expect(settings).toEqual({ id: 1, site_name: "Launchpad" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055/items/site_settings?fields=*", {
      headers: HEADERS,
      cache: "force-cache",
      next: { tags: ["site_settings"] },
    });
  });

  it("singleton s vazbami na jiné kolekce čte s jejich tagy", async () => {
    const fetchMock = vi.fn(async () => Response.json({ data: { id: 1 } }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchSingleton("http://cms", "site_settings", {}, ["site_settings", "locations"]);

    expect(fetchMock.mock.lastCall).toEqual([
      "http://cms/items/site_settings?",
      expect.objectContaining({ next: { tags: ["site_settings", "locations"] } }),
    ]);
  });

  it("neuložený singleton (výchozí hodnoty s id: null) → null", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ data: { id: null, site_name: null } })));

    await expect(fetchSingleton("http://cms", "site_settings", { fields: "*" })).resolves.toBeNull();
  });

  it("chybová odpověď CMS vyhodí DirectusRequestError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("boom", { status: 503 })));

    await expect(fetchSingleton("http://cms", "site_settings", {})).rejects.toMatchObject({
      collection: "site_settings",
      status: 503,
    });
  });
});
