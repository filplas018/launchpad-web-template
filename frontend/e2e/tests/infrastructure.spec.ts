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

  test("health Directusu (ověřuje i SMTP) je přes Caddy nedostupný (404)", async ({ request }) => {
    const response = await request.get(`${CMS_URL}/server/health`, { ignoreHTTPSErrors: true });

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

test.describe("Directus – role a tokeny", () => {
  const admin = () => ({ Authorization: `Bearer ${adminToken()}` });

  test("token nasazení drží servisní uživatel bez e-mailu, ne lidský admin", async ({ request }) => {
    const response = await request.get(`${CMS_URL}/users/me?fields=email,first_name`, { headers: admin() });
    const { data } = (await response.json()) as { data: { email: string | null; first_name: string } };

    expect(data).toEqual({ email: null, first_name: "Nasazení" });
  });

  test("Editor upraví obsah, ale ne nastavení, role ani uživatele", async ({ request }) => {
    const roles = await request.get(`${CMS_URL}/roles?filter[name][_in]=Editor,Administrator&fields=id,name`, {
      headers: admin(),
    });
    const { data: roleList } = (await roles.json()) as { data: { id: string; name: string }[] };
    const roleId = (name: string) => roleList.find((role) => role.name === name)?.id;
    const token = `e2e-editor-${Date.now()}-0123456789abcdef`;
    const created = await request.post(`${CMS_URL}/users?fields=id`, {
      headers: admin(),
      data: { first_name: "E2E", last_name: "Editor", role: roleId("Editor"), token, status: "active" },
    });
    const { data: user } = (await created.json()) as { data: { id: string } };
    const editor = { Authorization: `Bearer ${token}` };
    try {
      const pages = await request.get(`${CMS_URL}/items/pages?fields=id,title&limit=1`, { headers: editor });
      const { data: pageList } = (await pages.json()) as { data: [{ id: number; title: string }] };
      const [page] = pageList;
      const save = await request.patch(`${CMS_URL}/items/pages/${page.id}`, { headers: editor, data: { title: page.title } });
      expect(save.status()).toBe(200);

      expect((await request.patch(`${CMS_URL}/settings`, { headers: editor, data: { project_name: "X" } })).status()).toBe(403);
      expect((await request.post(`${CMS_URL}/users`, { headers: editor, data: { first_name: "X" } })).status()).toBe(403);
      expect((await request.patch(`${CMS_URL}/roles/${roleId("Editor")}`, { headers: editor, data: { name: "X" } })).status()).toBe(403);
      expect((await request.patch(`${CMS_URL}/users/me`, { headers: editor, data: { role: roleId("Administrator") } })).status()).toBe(403);
    } finally {
      await request.delete(`${CMS_URL}/users/${user.id}`, { headers: admin() });
    }
  });
});
