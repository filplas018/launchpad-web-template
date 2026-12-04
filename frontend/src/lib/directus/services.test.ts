import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchItems } from "./client";

vi.mock("../runtime-env", () => ({
  getRuntimeEnv: vi.fn(async () => ({
    DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
    DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  })),
}));

vi.mock("./client", () => ({ fetchItems: vi.fn() }));

const { getServiceBySlug, getServices } = await import("./services");
const fetchItemsMock = vi.mocked(fetchItems);

const PUBLISHED = { "filter[status][_eq]": "published", sort: "sort,id" };

beforeEach(() => {
  fetchItemsMock.mockReset();
});

describe("getServices", () => {
  it("načte všechny publikované služby v pořadí z administrace a fotky převede na URL", async () => {
    fetchItemsMock.mockResolvedValue([
      { id: 1, title: "Konzultace", slug: "konzultace", icon: "lightbulb", summary: "S", image: "file-1" },
      { id: 2, title: "Realizace", slug: "realizace", icon: null, summary: "R", image: null },
    ]);

    const services = await getServices();

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "services", {
      ...PUBLISHED,
      fields: "id,title,slug,icon,summary,image",
      limit: "-1",
    });
    expect(services).toEqual([
      {
        id: 1,
        title: "Konzultace",
        slug: "konzultace",
        icon: "lightbulb",
        summary: "S",
        image: "https://cms.example.cz/assets/file-1",
      },
      { id: 2, title: "Realizace", slug: "realizace", icon: null, summary: "R", image: null },
    ]);
  });
});

describe("getServiceBySlug", () => {
  it("hledá publikovanou službu podle slugu i s texty detailu; fotku převede na URL", async () => {
    fetchItemsMock.mockResolvedValue([{ id: 3, slug: "realizace", title: "Realizace", image: { id: "file-3" } }]);

    const service = await getServiceBySlug("realizace");

    expect(fetchItemsMock).toHaveBeenCalledExactlyOnceWith("http://acme_directus:8055", "services", {
      ...PUBLISHED,
      fields: "id,title,slug,icon,summary,image,intro,content,highlights,seo_description",
      "filter[slug][_eq]": "realizace",
      limit: "1",
    });
    expect(service).toEqual({ id: 3, slug: "realizace", title: "Realizace", image: "https://cms.example.cz/assets/file-3" });
  });

  it("neexistující služba → null", async () => {
    fetchItemsMock.mockResolvedValue([]);

    await expect(getServiceBySlug("neexistuje")).resolves.toBeNull();
  });

  it("neplatný slug vůbec nedotazuje CMS", async () => {
    await expect(getServiceBySlug("../items/users")).resolves.toBeNull();
    expect(fetchItemsMock).not.toHaveBeenCalled();
  });
});
