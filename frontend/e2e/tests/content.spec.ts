import { expect, test } from "@playwright/test";

import { BASE_URL, dismissCookieBanner, jsonLd, seededArticle } from "../env";

// Obsah pochází z výchozího seedu CMS (cms/seed/content.mjs), který scripts/e2e.sh nahraje do čistého Directusu.

test.describe("obsah z Directusu", () => {
  test("úvodní stránka: hero, karty služeb, fotodlaždice a SEO metadata", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /Konzultace/ }).first()).toHaveAttribute("href", "/sluzby/konzultace");
    await expect(page.getByRole("heading", { level: 3, name: "Veřejná správa" })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", BASE_URL);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Launchpad");
    // Výchozí obrázek pro sdílení z Nastavení webu
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/assets\//);
    // Strukturovaná data o firmě z Nastavení webu a první provozovny
    const [business] = await jsonLd(page);
    expect(business).toMatchObject({
      "@type": "LocalBusiness",
      "@id": `${BASE_URL}/#firma`,
      name: "Launchpad",
      telephone: "+420 123 456 789",
      address: { streetAddress: "Ukázková 1", postalCode: "110 00", addressLocality: "Praha 1" },
      vatID: "CZ12345678",
    });
  });

  test("hlavička: logo z CMS a odkaz na aktuální stránku", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("banner").getByRole("img", { name: "Launchpad" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Hlavní navigace" }).getByRole("link", { name: "Kontakt" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("služby: přehled vede na stránku služby s obsahem z Markdownu a seznamem bodů", async ({ page }) => {
    await page.goto("/sluzby");
    await page.getByRole("main").getByRole("link", { name: /Realizace/ }).first().click();

    await expect(page).toHaveURL("/sluzby/realizace");
    await expect(page.getByRole("heading", { level: 1, name: "Realizace" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Bez překvapení" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Co zahrnuje" })).toBeVisible();

    // Metadata tak, jak je vidí vyhledávač (přímé načtení, ne klientská navigace)
    await page.reload();
    await expect(page).toHaveTitle("Realizace | Launchpad");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${BASE_URL}/sluzby/realizace`);
    // Služba s firmou jako poskytovatelem (firma je v layoutu)
    expect(await jsonLd(page)).toContainEqual(
      expect.objectContaining({ "@type": "Service", name: "Realizace", provider: { "@id": `${BASE_URL}/#firma` } }),
    );
  });

  test("kontakt: provozovny s otevírací dobou, výzvou, kontaktní osoby a fakturační údaje", async ({ page }) => {
    await page.goto("/kontakt");

    await expect(page.getByRole("heading", { level: 3, name: "Pobočka Brno" })).toBeVisible();
    await expect(page.getByText("Otevírací doba").first()).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /987 654 321/ }).first()).toHaveAttribute(
      "href",
      "tel:+420987654321",
    );
    await expect(page.getByRole("link", { name: "Napsat zprávu" })).toHaveAttribute("href", "/kontakt#formular");
    const people = page.locator("section", { has: page.getByRole("heading", { level: 2, name: "S kým budete mluvit" }) });
    await expect(people.getByRole("heading", { level: 3 })).toHaveCount(5);
    await expect(people.getByRole("link", { name: /jana.svobodova@example.cz/ })).toHaveAttribute(
      "href",
      "mailto:jana.svobodova@example.cz",
    );
    await expect(page.getByRole("main").getByText("IČ: 12345678")).toBeVisible();
  });

  test("textová stránka z CMS je na vlastní adrese a odkazuje na ni patička", async ({ page }) => {
    await page.goto("/");
    await dismissCookieBanner(page);
    await page.getByRole("contentinfo").getByRole("link", { name: "Ochrana osobních údajů" }).click();

    await expect(page).toHaveURL("/ochrana-osobnich-udaju");
    await expect(page.getByRole("heading", { level: 1, name: "Ochrana osobních údajů" })).toBeVisible();
  });

  test("blog vede na detail článku s vykresleným Markdownem bez raw HTML", async ({ page }) => {
    const { title, slug } = seededArticle();

    await page.goto("/blog");
    await page.getByRole("link", { name: title }).click();

    await expect(page).toHaveURL(`/blog/${slug}`);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Podnadpis z Markdownu" })).toBeVisible();
    await expect(page.locator("strong", { hasText: "tučným" })).toBeVisible();
    expect(await page.evaluate(() => "__xss" in window)).toBe(false);

    // Metadata tak, jak je vidí vyhledávač (přímé načtení, ne klientská navigace)
    await page.reload();
    await expect(page).toHaveTitle(new RegExp(title));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${BASE_URL}/blog/${slug}`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  });

  test("neexistující stránka, služba i článek vrátí 404", async ({ page }) => {
    for (const path of ["/tato-stranka-neexistuje", "/sluzby/neexistuje", "/blog/tento-clanek-neexistuje"]) {
      const response = await page.goto(path);

      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Stránka nenalezena" })).toBeVisible();
    }
  });

  test("sitemap obsahuje stránky, služby, textové stránky i publikovaný článek", async ({ request }) => {
    const response = await request.get("/sitemap.xml");

    expect(response.status()).toBe(200);
    const body = await response.text();
    for (const path of ["/sluzby", "/kontakt", "/blog", "/sluzby/konzultace", "/ochrana-osobnich-udaju"]) {
      expect(body).toContain(`<loc>${BASE_URL}${path}</loc>`);
    }
    expect(body).toContain(`<loc>${BASE_URL}/blog/${seededArticle().slug}</loc>`);
  });
});
