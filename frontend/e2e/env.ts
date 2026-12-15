import type { Page } from "@playwright/test";

// Proměnné prostředí E2E testů (nastavuje scripts/e2e.sh / CI)
export const BASE_URL = (process.env.E2E_BASE_URL ?? "https://launchpad.localhost").replace(/\/+$/, "");
export const CMS_URL = (process.env.E2E_CMS_URL ?? "https://cms.launchpad.localhost").replace(/\/+$/, "");
export const MAILPIT_URL = (process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:8025").replace(/\/+$/, "");
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@example.com";

export function adminToken(): string {
  const token = process.env.E2E_ADMIN_TOKEN;
  if (!token) {
    throw new Error("Nastavte E2E_ADMIN_TOKEN (statický token administrátora Directusu).");
  }
  return token;
}

// Článek založený v global-setup; data se testům předávají přes process.env
export const seededArticle = () => ({
  slug: process.env.E2E_ARTICLE_SLUG ?? "",
  title: process.env.E2E_ARTICLE_TITLE ?? "",
});

// Cookie lišta je přichycená dole a v testech by překrývala formuláře a patičku
export async function dismissCookieBanner(page: Page): Promise<void> {
  await page.getByRole("dialog", { name: "Cookies a soukromí" }).getByRole("button", { name: "Odmítnout vše" }).click();
}

// Strukturovaná data stránky (všechny bloky <script type="application/ld+json"> v pořadí v HTML)
export async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.map((text) => JSON.parse(text) as Record<string, unknown>);
}
