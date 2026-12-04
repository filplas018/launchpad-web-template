import { expect, test } from "@playwright/test";

// Plynulý scroll (Lenis) a animace prvků při scrollu (components/ScrollEffects).

test.describe("pohyb při scrollu", () => {
  test("prvek pod obrazovkou je skrytý a odkryje se, když k němu čtenář doscrolluje", async ({ page }) => {
    await page.goto("/sluzby");
    const form = page.locator("#formular [data-reveal]").first();

    await expect(page.locator("html")).toHaveClass(/reveal-ready/);
    await expect(form).not.toHaveAttribute("data-revealed");

    await form.scrollIntoViewIfNeeded();

    await expect(form).toHaveAttribute("data-revealed", "");
    await expect(form).toHaveCSS("opacity", "1");
  });

  test("tlačítko s kotvou plynule doscrolluje na formulář na téže stránce", async ({ page }) => {
    await page.goto("/sluzby");
    const inquiry = page.locator("#formular");
    await expect(inquiry).not.toBeInViewport();

    await page.getByRole("main").getByRole("link", { name: "Napsat zprávu" }).first().click();

    await expect(inquiry).toBeInViewport();
    await expect(inquiry.getByRole("heading", { name: "Napište nám" })).toBeInViewport();
  });

  test("s „omezit pohyb“ v systému se nic neskrývá ani neanimuje", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/sluzby");

    await expect(page.locator("html")).not.toHaveClass(/reveal-ready/);
    await expect(page.locator("#formular [data-reveal]").first()).toHaveCSS("opacity", "1");
  });
});
