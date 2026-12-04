import { type APIRequestContext, expect, request, test } from "@playwright/test";

import { adminToken, BASE_URL, CMS_URL, dismissCookieBanner } from "../env";

// Banner přes stránku z CMS (Obsah → Bannery): po zveřejnění se ukáže, po zavření si ho prohlížeč
// pamatuje. Na konci se banner smaže a test počká, až z webu zmizí – jinak by překrýval další testy.

const REVALIDATION_TIMEOUT_MS = 30_000;

async function homeContains(text: string): Promise<boolean> {
  const frontend = await request.newContext({ baseURL: BASE_URL, ignoreHTTPSErrors: true });
  const response = await frontend.get("/");
  const contains = (await response.text()).includes(text);
  await frontend.dispose();
  return contains;
}

test.describe("banner přes stránku", () => {
  let cms: APIRequestContext;
  let bannerId: number | undefined;
  const title = `E2E banner ${Date.now().toString(36)}`;

  test.beforeAll(async () => {
    cms = await request.newContext({
      baseURL: CMS_URL,
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { Authorization: `Bearer ${adminToken()}` },
    });
    const response = await cms.post("/items/promo_banners", {
      data: {
        status: "published",
        title,
        text: "Text banneru s **tučným** písmem.",
        button_label: "Na kontakt",
        button_url: "/kontakt",
        delay: 0,
        dismiss_days: 7,
      },
    });
    expect(response.ok(), await response.text()).toBe(true);
    bannerId = ((await response.json()) as { data: { id: number } }).data.id;
    await expect.poll(() => homeContains(title), { timeout: REVALIDATION_TIMEOUT_MS }).toBe(true);
  });

  test.afterAll(async () => {
    if (bannerId !== undefined) {
      await cms.delete(`/items/promo_banners/${bannerId}`);
      await expect.poll(() => homeContains(title), { timeout: REVALIDATION_TIMEOUT_MS }).toBe(false);
    }
    await cms.dispose();
  });

  test("ukáže se po volbě v cookie liště, zavře se a po návratu na web zůstane zavřený", async ({ page }) => {
    const banner = page.getByRole("dialog", { name: title });
    await page.goto("/");

    // Cookie lišta má přednost – dvě překryvné vrstvy naráz ne
    await expect(page.getByRole("dialog", { name: "Cookies a soukromí" })).toBeVisible();
    await expect(banner).toBeHidden();
    await dismissCookieBanner(page);

    await expect(banner).toBeVisible();
    await expect(banner.locator("strong", { hasText: "tučným" })).toBeVisible();
    // Modální dialog: stránka pod ním se neposouvá
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe("visible");

    await banner.getByRole("button", { name: "Zavřít" }).click();
    await expect(banner).toBeHidden();

    await page.goto("/kontakt");
    await page.waitForLoadState("networkidle");
    await expect(banner).toBeHidden();
  });

  test("Esc banner zavře, tlačítko vede na svůj odkaz", async ({ page }) => {
    const banner = page.getByRole("dialog", { name: title });
    await page.goto("/");
    await dismissCookieBanner(page);

    await expect(banner).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(banner).toBeHidden();

    await page.evaluate(() => window.localStorage.removeItem("promo-banner"));
    await page.reload();
    await banner.getByRole("link", { name: "Na kontakt" }).click();
    await expect(page).toHaveURL(/\/kontakt$/);
    await expect(banner).toBeHidden();
  });
});
