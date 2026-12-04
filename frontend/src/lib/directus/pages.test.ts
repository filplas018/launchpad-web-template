import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { BLOCK_COLLECTIONS, getPageByPermalink, getPagePermalinks, isValidPermalink, mapBlock, toPermalink } =
  await import("./pages");
const fetchItemsMock = vi.mocked(fetchItems);

const PUBLIC_URL = "https://cms.example.cz";
const LOCATION_FIELDS = [
  "id",
  "name",
  "street",
  "city",
  "map_url",
  "phone",
  "email",
  "opening_hours",
  "note",
  "cta_title",
  "cta_text",
  "cta_label",
  "cta_url",
];

beforeEach(() => {
  fetchItemsMock.mockReset();
});

describe("toPermalink", () => {
  it.each([
    [undefined, "/"],
    [[], "/"],
    [["kontakt"], "/kontakt"],
    [["o-nas", "tym"], "/o-nas/tym"],
  ])("segmenty %j → %s", (segments, permalink) => {
    expect(toPermalink(segments)).toBe(permalink);
  });
});

describe("isValidPermalink", () => {
  it.each(["/", "/kontakt", "/o-nas/tym", "/sluzby-2026", "/sluzby", "/blogy/novinky", "/a1/b-2/c"])("%s je platná adresa", (permalink) => {
    expect(isValidPermalink(permalink)).toBe(true);
  });

  it.each([
    "",
    "kontakt",
    "/kontakt/",
    "//kontakt",
    "/Kontakt",
    "/o nas",
    "/o--nas",
    "/-nas",
    "/nas-",
    "/kontakt.php",
    "/../items/users",
    "/kontakt?x=1",
    // Vyhrazeno pro šablony služby a článku
    "/sluzby/konzultace",
    "/blog/clanek",
    "/žluť",
  ])("%j není platná adresa", (permalink) => {
    expect(isValidPermalink(permalink)).toBe(false);
  });

  it("delší adresu než 200 znaků odmítne", () => {
    expect(isValidPermalink(`/${"a".repeat(199)}`)).toBe(true);
    expect(isValidPermalink(`/${"a".repeat(200)}`)).toBe(false);
  });
});

describe("mapBlock", () => {
  it.each(["block_hero", "block_image_text", "block_feature_band"] as const)(
    "%s: fotku převede na veřejnou URL",
    (collection) => {
      const block = mapBlock(PUBLIC_URL, { id: 5, collection, item: { id: 7, title: "Nadpis", image: { id: "file-7" } } });

      expect(block).toEqual({
        id: 5,
        collection,
        item: { id: 7, title: "Nadpis", image: "https://cms.example.cz/assets/file-7" },
      });
    },
  );

  it("blok s fotkou bez nahraného souboru má místo URL null", () => {
    expect(mapBlock(PUBLIC_URL, { id: 1, collection: "block_hero", item: { id: 1, title: "Úvod", image: null } })).toEqual({
      id: 1,
      collection: "block_hero",
      item: { id: 1, title: "Úvod", image: null },
    });
  });

  it("u ostatních bloků pole nemění – ID souboru ani provozovnu nepřepisuje", () => {
    const item = { id: 3, title: "Kontakt", image: "file-3", location: { id: 1, name: "Pobočka" } };

    expect(mapBlock(PUBLIC_URL, { id: 2, collection: "block_text", item })).toEqual({
      id: 2,
      collection: "block_text",
      item,
    });
  });

  it("fotodlaždice seřadí podle pořadí z CMS (bez pořadí na konec) a fotky převede na URL", () => {
    const block = mapBlock(PUBLIC_URL, {
      id: 6,
      collection: "block_tiles",
      item: {
        id: 2,
        variant: "cards",
        tiles: [
          { id: 9, sort: null, title: "Nová", text: null, image: null, block_tiles_id: 2 },
          { id: 8, sort: 2, title: "Druhá", text: "B", image: "file-8", block_tiles_id: 2 },
          { id: 7, sort: 1, title: "První", text: "A", image: { id: "file-7" }, block_tiles_id: 2 },
          { id: 5, sort: null, title: "Starší nová", text: null, image: null, block_tiles_id: 2 },
        ],
      },
    });

    expect(block).toEqual({
      id: 6,
      collection: "block_tiles",
      item: {
        id: 2,
        variant: "cards",
        tiles: [
          { id: 7, title: "První", text: "A", image: "https://cms.example.cz/assets/file-7" },
          { id: 8, title: "Druhá", text: "B", image: "https://cms.example.cz/assets/file-8" },
          { id: 5, title: "Starší nová", text: null, image: null },
          { id: 9, title: "Nová", text: null, image: null },
        ],
      },
    });
  });

  it("fotodlaždice bez dlaždic → prázdný seznam", () => {
    expect(mapBlock(PUBLIC_URL, { id: 6, collection: "block_tiles", item: { id: 2, variant: "overlay" } })).toEqual({
      id: 6,
      collection: "block_tiles",
      item: { id: 2, variant: "overlay", tiles: [] },
    });
  });

  it("kontaktní osoby seřadí podle pořadí z CMS a fotky převede na URL", () => {
    const person = { position: null, phone: null, email: null, block_contacts_id: 4 };
    const block = mapBlock(PUBLIC_URL, {
      id: 7,
      collection: "block_contacts",
      item: {
        id: 4,
        title: "Lidé",
        contacts: [
          { ...person, id: 3, sort: null, name: "Nová", photo: null, silhouette: "female" },
          { ...person, id: 2, sort: 2, name: "Druhý", photo: "file-2", silhouette: "male" },
          { ...person, id: 1, sort: 1, name: "První", photo: { id: "file-1" }, silhouette: "male" },
        ],
      },
    });

    const mapped = { position: null, phone: null, email: null, block_contacts_id: 4 };
    expect(block).toEqual({
      id: 7,
      collection: "block_contacts",
      item: {
        id: 4,
        title: "Lidé",
        contacts: [
          { ...mapped, id: 1, name: "První", photo: "https://cms.example.cz/assets/file-1", silhouette: "male" },
          { ...mapped, id: 2, name: "Druhý", photo: "https://cms.example.cz/assets/file-2", silhouette: "male" },
          { ...mapped, id: 3, name: "Nová", photo: null, silhouette: "female" },
        ],
      },
    });
  });

  it("kontaktní osoby bez osob → prázdný seznam", () => {
    expect(mapBlock(PUBLIC_URL, { id: 7, collection: "block_contacts", item: { id: 4 } })).toEqual({
      id: 7,
      collection: "block_contacts",
      item: { id: 4, contacts: [] },
    });
  });

  it.each([
    ["neznámý typ bloku", { id: 1, collection: "block_carousel", item: { id: 1 } }],
    ["blok bez typu", { id: 2, collection: null, item: { id: 1 } }],
    ["smazanou položku bloku", { id: 3, collection: "block_text", item: null }],
  ])("%s přeskočí (null)", (_name, block) => {
    expect(mapBlock(PUBLIC_URL, block)).toBeNull();
  });
});

describe("getPageByPermalink", () => {
  it("načte publikovanou stránku podle adresy se všemi bloky v pořadí a s tagy všech jejích kolekcí", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await getPageByPermalink("/o-nas");

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith(
      "http://acme_directus:8055",
      "pages",
      expect.objectContaining({
        "filter[status][_eq]": "published",
        "filter[permalink][_eq]": "/o-nas",
        "deep[blocks][_sort]": "sort,id",
        limit: "1",
      }),
      expect.arrayContaining([
        "pages",
        "pages_blocks",
        ...BLOCK_COLLECTIONS,
        "block_tiles_items",
        "block_contacts_items",
        "locations",
      ]),
    );
    const fields = fetchItemsMock.mock.lastCall?.[2].fields?.split(",");
    expect(fields).toEqual(
      expect.arrayContaining([
        "id",
        "title",
        "permalink",
        "seo_title",
        "seo_description",
        "seo_image",
        "blocks.id",
        "blocks.collection",
      ]),
    );
    for (const block of BLOCK_COLLECTIONS) {
      expect(fields).toContain(`blocks.item:${block}.*`);
    }
    for (const field of ["id", "sort", "title", "text", "image"]) {
      expect(fields).toContain(`blocks.item:block_tiles.tiles.${field}`);
    }
    for (const field of ["id", "sort", "name", "position", "phone", "email", "photo", "silhouette"]) {
      expect(fields).toContain(`blocks.item:block_contacts.contacts.${field}`);
    }
    for (const field of LOCATION_FIELDS) {
      expect(fields).toContain(`blocks.item:block_text.location.${field}`);
      expect(fields).toContain(`blocks.item:block_form.location.${field}`);
    }
  });

  it("vrátí stránku s URL obrázku pro sdílení a jen s bloky, které web umí vykreslit", async () => {
    fetchItemsMock.mockResolvedValue([
      {
        id: 4,
        status: "published",
        title: "O nás",
        permalink: "/o-nas",
        seo_title: "O firmě Launchpad",
        seo_description: "Kdo jsme",
        seo_image: { id: "seo-file" },
        blocks: [
          { id: 10, collection: "block_hero", item: { id: 1, title: "O nás", image: "hero-file" } },
          { id: 11, collection: "block_carousel", item: { id: 1 } },
          { id: 12, collection: "block_text", item: null },
          { id: 13, collection: "block_cta", item: { id: 2, title: "Ozvěte se" } },
        ],
      },
    ]);

    await expect(getPageByPermalink("/o-nas")).resolves.toEqual({
      id: 4,
      title: "O nás",
      permalink: "/o-nas",
      seo_title: "O firmě Launchpad",
      seo_description: "Kdo jsme",
      seo_image: "https://cms.example.cz/assets/seo-file",
      blocks: [
        { id: 10, collection: "block_hero", item: { id: 1, title: "O nás", image: "https://cms.example.cz/assets/hero-file" } },
        { id: 13, collection: "block_cta", item: { id: 2, title: "Ozvěte se" } },
      ],
    });
  });

  it("stránka bez bloků a bez obrázku pro sdílení", async () => {
    fetchItemsMock.mockResolvedValue([{ id: 1, title: "Úvod", permalink: "/", seo_image: null }]);

    await expect(getPageByPermalink("/")).resolves.toMatchObject({ seo_image: null, blocks: [] });
  });

  it("neexistující (nebo nepublikovaná) stránka → null", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await expect(getPageByPermalink("/neexistuje")).resolves.toBeNull();
  });

  it("neplatnou adresu vůbec nehledá v CMS", async () => {
    await expect(getPageByPermalink("/wp-login.php")).resolves.toBeNull();
    expect(fetchItemsMock).not.toHaveBeenCalled();
  });
});

describe("getPagePermalinks", () => {
  it("načte adresy všech publikovaných stránek", async () => {
    const permalinks = [{ permalink: "/" }, { permalink: "/kontakt" }];
    fetchItemsMock.mockResolvedValue(permalinks);

    await expect(getPagePermalinks()).resolves.toEqual(permalinks);
    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "pages", {
      fields: "permalink",
      "filter[status][_eq]": "published",
      sort: "sort,id",
      limit: "-1",
    });
  });
});
