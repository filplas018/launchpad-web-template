import { expect, test } from "@playwright/test";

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
  // >>> backend

  test("/api/health jde na backend a vrací 200", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
  // <<< backend
});
