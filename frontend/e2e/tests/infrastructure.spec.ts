import { expect, test } from "@playwright/test";

import { adminToken, CMS_URL } from "../env";

test.describe("směrování a indexace (mimo produkci)", () => {
  test("robots.txt zakazuje indexaci", async ({ request }) => {
    const response = await request.get("/robots.txt");

    expect(response.status()).toBe(200);
    expect(await response.text()).toMatch(/User-Agent: \*\s+Disallow: \//i);
  });

  test("stránky posílají X-Robots-Tag: noindex, nofollow", async ({ request }) => {
    const response = await request.get("/");

    expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  });

  test("interní revalidace je přes Caddy nedostupná (404)", async ({ request }) => {
    const response = await request.post("/internal/revalidate", {
      headers: { Authorization: "Bearer cokoliv" },
      data: { collection: "articles" },
    });

    expect(response.status()).toBe(404);
  });

  test("Caddy posílá bezpečnostní hlavičky", async ({ request }) => {
    const headers = (await request.get("/")).headers();

    expect(headers["strict-transport-security"]).toBe("max-age=31536000");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("tělo požadavku nad 1 MB Caddy odmítne (413)", async ({ request }) => {
    const response = await request.post("/api/forms/contact", {
      headers: { "Content-Type": "application/json" },
      data: JSON.stringify({ message: "x".repeat(2 * 1024 * 1024) }),
    });

    expect(response.status()).toBe(413);
  });
  // >>> backend

  test("/api/health jde na backend a vrací 200", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
  // <<< backend
});

test.describe("Directus bez tokenu (veřejná role)", () => {
  const admin = () => ({ Authorization: `Bearer ${adminToken()}` });

  test("obsah, koncepty ani nastavení nejdou přečíst (403)", async ({ request }) => {
    for (const collection of ["pages", "pages_blocks", "block_text", "locations", "site_settings"]) {
      const response = await request.get(`${CMS_URL}/items/${collection}`);

      expect(response.status(), collection).toBe(403);
    }
  });

  test("obrázek jde stáhnout jen přes preset, jiné transformace ne", async ({ request }) => {
    const files = await request.get(`${CMS_URL}/files?filter[type][_starts_with]=image/&fields=id&limit=1`, {
      headers: admin(),
    });
    const { data } = (await files.json()) as { data: [{ id: string }] };
    const [{ id }] = data;

    expect((await request.get(`${CMS_URL}/assets/${id}`)).status()).toBe(200);
    expect((await request.get(`${CMS_URL}/assets/${id}?key=web-640`)).status()).toBe(200);
    expect((await request.get(`${CMS_URL}/assets/${id}?width=123`)).ok()).toBe(false);
  });

  test("soubor, který není obrázek, veřejně stáhnout nejde", async ({ request }) => {
    const upload = await request.post(`${CMS_URL}/files`, {
      headers: admin(),
      multipart: { file: { name: "interni.txt", mimeType: "text/plain", buffer: Buffer.from("interní dokument") } },
    });
    const { data } = (await upload.json()) as { data: { id: string } };
    const { id } = data;
    try {
      expect((await request.get(`${CMS_URL}/assets/${id}`)).status()).toBe(403);
    } finally {
      await request.delete(`${CMS_URL}/files/${id}`, { headers: admin() });
    }
  });
});
