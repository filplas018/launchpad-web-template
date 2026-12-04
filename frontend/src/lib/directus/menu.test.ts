import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { getMenus } = await import("./menu");
const fetchItemsMock = vi.mocked(fetchItems);

beforeEach(() => {
  fetchItemsMock.mockReset();
});

describe("getMenus", () => {
  it("načte viditelné položky v pořadí z administrace; obnoví je i změna stránky", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await getMenus();

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith(
      "http://acme_directus:8055",
      "menu_items",
      { fields: "id,menu,label,url,page.permalink", "filter[visible][_eq]": "true", sort: "sort,id", limit: "-1" },
      ["menu_items", "pages"],
    );
  });

  it("rozdělí odkazy na hlavičku a patičku; stránka má přednost před jiným odkazem", async () => {
    fetchItemsMock.mockResolvedValue([
      { id: 1, menu: "header", label: "Služby", url: "/stara-adresa", page: { permalink: "/sluzby" } },
      { id: 2, menu: "footer", label: "Aktuality", url: "/blog", page: null },
      { id: 3, menu: "header", label: "Úvod", url: null, page: { permalink: "/" } },
      { id: 4, menu: "footer", label: "Facebook", url: "https://facebook.com/launchpad", page: null },
    ]);

    await expect(getMenus()).resolves.toEqual({
      header: [
        { id: 1, label: "Služby", href: "/sluzby" },
        { id: 3, label: "Úvod", href: "/" },
      ],
      footer: [
        { id: 2, label: "Aktuality", href: "/blog" },
        { id: 4, label: "Facebook", href: "https://facebook.com/launchpad" },
      ],
    });
  });

  it("položku bez stránky (nepublikovaná) i bez jiného odkazu vynechá", async () => {
    fetchItemsMock.mockResolvedValue([
      { id: 1, menu: "header", label: "Koncept", url: null, page: null },
      { id: 2, menu: "header", label: "Prázdná adresa", url: "", page: null },
      { id: 3, menu: "footer", label: "Kontakt", url: null, page: { permalink: "/kontakt" } },
    ]);

    await expect(getMenus()).resolves.toEqual({
      header: [],
      footer: [{ id: 3, label: "Kontakt", href: "/kontakt" }],
    });
  });
});
