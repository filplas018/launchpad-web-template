import { type APIRequestContext, expect, request, test } from "@playwright/test";

import { adminToken, CMS_URL } from "../env";

// Stránka poskládaná v CMS z bloků se objeví na webu i v menu a reaguje na úpravu bloku
// (Directus Flow → revalidace). Na konci se stránka i položka menu smažou.

const REVALIDATION_TIMEOUT_MS = 30_000;

type Created = { pageId: number; menuItemId: number; textBlockId: number };

async function createPage(cms: APIRequestContext, permalink: string, title: string): Promise<Created> {
  const pageResponse = await cms.post("/items/pages?fields=id,blocks.collection,blocks.item", {
    data: {
      status: "published",
      title,
      permalink,
      blocks: [
        { collection: "block_text", item: { eyebrow: "E2E", title: "Blok textu z CMS", text: "Odstavec s **tučným** textem.", layout: "split" } },
        {
          collection: "block_tiles",
          item: { title: "Dlaždice z CMS", variant: "cards", tiles: [{ sort: 2, title: "Druhá dlaždice" }, { sort: 1, title: "První dlaždice" }] },
        },
        { collection: "block_faq", item: { title: "Dotazy z CMS", items: [{ question: "Funguje skládání stránek?", answer: "Ano." }] } },
        {
          collection: "block_contacts",
          item: {
            title: "Lidé z CMS",
            contacts: [
              { sort: 2, name: "Druhá osoba", email: "druha@example.cz", silhouette: "female" },
              { sort: 1, name: "První osoba", phone: "+420 777 000 111", silhouette: "male" },
            ],
          },
        },
        { collection: "block_cta", item: { title: "Výzva z CMS", button_label: "Na kontakt", button_url: "/kontakt" } },
      ],
    },
  });
  expect(pageResponse.ok(), await pageResponse.text()).toBe(true);
  const page = (await pageResponse.json()) as { data: { id: number; blocks: { collection: string; item: number }[] } };
  const menuResponse = await cms.post("/items/menu_items", {
    data: { menu: "header", visible: true, label: title, page: page.data.id, sort: 99 },
  });
  expect(menuResponse.ok(), await menuResponse.text()).toBe(true);
  const menuItem = (await menuResponse.json()) as { data: { id: number } };
  const textBlock = page.data.blocks.find((block) => block.collection === "block_text");
  return { pageId: page.data.id, menuItemId: menuItem.data.id, textBlockId: Number(textBlock?.item) };
}

test.describe("stránky skládané z bloků v CMS", () => {
  let cms: APIRequestContext;
  let created: Created | undefined;

  test.beforeAll(async () => {
    cms = await request.newContext({
      baseURL: CMS_URL,
      ignoreHTTPSErrors: true,
      extraHTTPHeaders: { Authorization: `Bearer ${adminToken()}` },
    });
  });

  test.afterAll(async () => {
    if (created) {
      await cms.delete(`/items/menu_items/${created.menuItemId}`);
      await cms.delete(`/items/pages/${created.pageId}`);
    }
    await cms.dispose();
  });

  test("nová stránka s bloky je na své adrese, v menu a úprava bloku se projeví", async ({ page }) => {
    const runId = Date.now().toString(36);
    const permalink = `/e2e-stranka-${runId}`;
    const title = `E2E stránka ${runId}`;

    // Úvodní stránka se dostane do cache dřív, než položka menu vznikne – menu musí obnovit revalidace
    await page.goto("/");
    created = await createPage(cms, permalink, title);

    const nav = page.getByRole("navigation", { name: "Hlavní navigace" });
    await expect(async () => {
      await page.goto("/");
      await expect(nav.getByRole("link", { name: title })).toHaveAttribute("href", permalink, { timeout: 1_000 });
    }).toPass({ timeout: REVALIDATION_TIMEOUT_MS });

    await nav.getByRole("link", { name: title }).click();
    await expect(page).toHaveURL(permalink);
    // Stránka nezačíná úvodní fotkou → tmavý pruh s názvem stránky jako nadpis 1. úrovně
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Blok textu z CMS" })).toBeVisible();
    await expect(page.locator("strong", { hasText: "tučným" })).toBeVisible();
    const section = (heading: string) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: heading }) });
    await expect(section("Dlaždice z CMS").getByRole("heading", { level: 3 })).toHaveText(["První dlaždice", "Druhá dlaždice"]);
    const people = section("Lidé z CMS");
    await expect(people.getByRole("heading", { level: 3 })).toHaveText(["První osoba", "Druhá osoba"]);
    await expect(people.getByRole("link", { name: /777 000 111/ })).toHaveAttribute("href", "tel:+420777000111");
    await expect(people.getByRole("link", { name: /druha@example.cz/ })).toHaveAttribute("href", "mailto:druha@example.cz");
    await expect(page.getByText("Funguje skládání stránek?")).toBeVisible();
    await expect(page.getByRole("link", { name: "Na kontakt" })).toHaveAttribute("href", "/kontakt");

    await cms.patch(`/items/block_text/${created.textBlockId}`, { data: { title: "Upravený blok z CMS" } });
    await expect(async () => {
      await page.reload();
      await expect(page.getByRole("heading", { level: 2, name: "Upravený blok z CMS" })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: REVALIDATION_TIMEOUT_MS });
  });
});
