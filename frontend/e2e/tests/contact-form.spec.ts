import { type APIRequestContext, expect, type Page, request, test } from "@playwright/test";

import { adminToken, CMS_URL, dismissCookieBanner } from "../env";

// Rate limit formuláře je 5 odeslání za minutu z jedné IP – tento soubor odesílá třikrát.
// Stav 429 a směrování na e-mail provozovny pokrývají unit testy.
// >>> backend
// Odpověď 200 = backend zprávu uložil (e-mail do Mailpitu ověřují testy backendu).
// <<< backend
// >>> no-backend
// Odpověď 200 = Mailpit zprávu přijal (bez toho route frontendu vrátí chybu).
// <<< no-backend

// ID provozovny vybrané v bloku Formulář na dané stránce (seed: obě stránky → Kancelář Praha)
async function locationId(cms: APIRequestContext, name: string): Promise<number> {
  const response = await cms.get(`/items/locations?filter[name][_eq]=${encodeURIComponent(name)}&fields=id`);
  const { data } = (await response.json()) as { data: { id: number }[] };
  return data[0]?.id ?? Number.NaN;
}

async function openForm(page: Page, path: string) {
  await page.goto(`${path}#formular`);
  await dismissCookieBanner(page);
}

async function fillForm(page: Page) {
  await page.getByLabel("Jméno").fill("E2E Tester");
  await page.getByLabel("Telefon (nepovinné)").fill("+420 777 000 111");
  await page.getByLabel("E-mail").fill("e2e@example.cz");
  await page.getByLabel("Zpráva").fill("Zpráva z E2E testu formuláře.");
}

async function submit(page: Page) {
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith("/api/forms/contact") && res.request().method() === "POST"),
    page.getByRole("button", { name: "Odeslat zprávu" }).click(),
  ]);
  return response;
}

test.describe("formuláře", () => {
  test("neplatný formulář zastaví validace na klientu bez požadavku na API", async ({ page }) => {
    let apiCalls = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/forms/contact")) {
        apiCalls += 1;
      }
    });
    await openForm(page, "/sluzby");

    await page.getByRole("button", { name: "Odeslat zprávu" }).click();

    await expect(page.getByText("Zadejte platný e-mail.")).toBeVisible();
    expect(apiCalls).toBe(0);
  });

  for (const path of ["/sluzby", "/kontakt"]) {
    test(`${path}: odeslání jde přímo na /api/forms/contact s provozovnou z bloku Formulář`, async ({ page }) => {
      // Veřejná role provozovny nečte (vidí jen obrázky) – ID se zjistí tokenem admina
      const cms = await request.newContext({
        baseURL: CMS_URL,
        ignoreHTTPSErrors: true,
        extraHTTPHeaders: { Authorization: `Bearer ${adminToken()}` },
      });
      const hq = await locationId(cms, "Kancelář Praha");
      await cms.dispose();
      await openForm(page, path);
      await fillForm(page);

      const response = await submit(page);

      // Server ověřil token u Cloudflare (testovací klíče z .env.e2e: dummy token vždy projde)
      expect(response.status()).toBe(200);
      expect(JSON.parse(response.request().postData() ?? "{}")).toMatchObject({
        location_id: hq,
        phone: "+420 777 000 111",
        turnstile_token: "XXXX.DUMMY.TOKEN.XXXX",
      });
      await expect(page.getByRole("status")).toContainText("Děkujeme");
      await expect(page.getByLabel("Jméno")).toHaveValue("");
    });
  }

  test("vyplněný honeypot dostane stejnou úspěšnou odpověď", async ({ page }) => {
    await openForm(page, "/kontakt");
    await fillForm(page);
    const honeypot = page.locator('input[name="website"]');
    await expect(honeypot).toHaveAttribute("tabindex", "-1");
    await honeypot.fill("https://spam.example", { force: true });

    const response = await submit(page);

    expect(JSON.parse(response.request().postData() ?? "{}")).toMatchObject({ website: "https://spam.example" });
    expect(response.status()).toBe(200);
    await expect(page.getByRole("status")).toContainText("Děkujeme");
  });

  test("formulář odkazuje na stránku o ochraně osobních údajů z Nastavení webu", async ({ page }) => {
    await openForm(page, "/sluzby");

    await expect(page.getByRole("link", { name: "zpracování osobních údajů" })).toHaveAttribute("href", "/ochrana-osobnich-udaju");
  });
});
