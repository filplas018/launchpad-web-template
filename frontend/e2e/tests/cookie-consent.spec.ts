import { expect, type Page, test } from "@playwright/test";

// GTM se v testech nestahuje – požadavky se zachytí a odpoví prázdným skriptem.
async function trackGtm(page: Page): Promise<{ count: () => number }> {
  let count = 0;
  await page.route("https://www.googletagmanager.com/**", async (route) => {
    count += 1;
    await route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
  });
  return { count: () => count };
}

async function consentCommands(page: Page): Promise<unknown[][]> {
  return page.evaluate(() =>
    (window.dataLayer ?? [])
      .map((entry) => Array.from(entry as ArrayLike<unknown>))
      .filter((args) => args[0] === "consent"),
  );
}

const banner = (page: Page) => page.getByRole("dialog", { name: "Cookies a soukromí" });

test.describe("cookie lišta (Consent Mode v2 basic)", () => {
  test("před souhlasem je vše denied a GTM se nenačte; po souhlasu update bez reloadu", async ({ page }) => {
    const gtm = await trackGtm(page);
    await page.goto("/");

    await expect(banner(page)).toBeVisible();
    expect(await consentCommands(page)).toEqual([
      [
        "consent",
        "default",
        { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
      ],
    ]);
    expect(gtm.count()).toBe(0);

    await banner(page).getByRole("button", { name: "Přijmout vše" }).click();

    await expect(banner(page)).toBeHidden();
    await expect.poll(gtm.count).toBeGreaterThan(0);
    expect((await consentCommands(page)).at(-1)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" },
    ]);

    // Volba přežije reload: lišta se už neukáže a GTM se načte hned
    await page.reload();
    await expect(banner(page)).toBeHidden();
    await expect.poll(gtm.count).toBeGreaterThan(1);
  });

  test("odmítnutí GTM nenačte; nastavení jde znovu otevřít z patičky", async ({ page }) => {
    const gtm = await trackGtm(page);
    await page.goto("/");

    await banner(page).getByRole("button", { name: "Odmítnout vše" }).click();
    await expect(banner(page)).toBeHidden();
    expect(gtm.count()).toBe(0);

    await page.getByRole("button", { name: "Nastavení cookies" }).click();
    await expect(banner(page)).toBeVisible();
    await banner(page).getByRole("checkbox", { name: /Analytika/ }).check();
    await banner(page).getByRole("button", { name: "Uložit volbu" }).click();

    await expect.poll(gtm.count).toBeGreaterThan(0);
    expect((await consentCommands(page)).at(-1)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
  });

  test("odvolání souhlasu smaže cookies Google a načte stránku znovu bez GTM", async ({ page, context }) => {
    const gtm = await trackGtm(page);
    await page.goto("/");
    await banner(page).getByRole("button", { name: "Přijmout vše" }).click();
    await expect.poll(gtm.count).toBeGreaterThan(0);
    // Cookies, které by uložil Google Analytics / Ads (GTM v testu je prázdný skript)
    await context.addCookies([
      { name: "_ga", value: "GA1.1.123", url: page.url() },
      { name: "_gcl_au", value: "1.1.456", url: page.url() },
    ]);
    const loadedBefore = gtm.count();

    await page.getByRole("button", { name: "Nastavení cookies" }).click();
    await Promise.all([
      page.waitForEvent("load"),
      banner(page).getByRole("button", { name: "Odmítnout vše" }).click(),
    ]);

    await expect(banner(page)).toBeHidden();
    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect(names.filter((name) => /^(_ga|_gcl_)/.test(name))).toEqual([]);
    await page.waitForLoadState("networkidle");
    expect(gtm.count()).toBe(loadedBefore);
  });
});
