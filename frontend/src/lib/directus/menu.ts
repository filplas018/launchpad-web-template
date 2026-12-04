import type { MenuItem } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { fetchItems } from "./client";

// Menu v hlavičce a patičce (kolekce `menu_items`). Odkaz vede na vybranou stránku, nebo na „jiný odkaz“.
export type MenuLink = { id: number; label: string; href: string };
export type Menus = Record<MenuItem["menu"], MenuLink[]>;

type RawMenuItem = Pick<MenuItem, "id" | "menu" | "label" | "url"> & { page: { permalink: string } | null };

export async function getMenus(): Promise<Menus> {
  const env = await getRuntimeEnv();
  // Skryté položky odfiltruje i oprávnění Public role; tag `pages` – změna adresy stránky změní odkaz
  const items = await fetchItems<RawMenuItem>(
    env.DIRECTUS_INTERNAL_URL,
    "menu_items",
    { fields: "id,menu,label,url,page.permalink", "filter[visible][_eq]": "true", sort: "sort,id", limit: "-1" },
    ["menu_items", "pages"],
  );
  const menus: Menus = { header: [], footer: [] };
  for (const item of items) {
    // Nepublikovanou stránku Public role nevidí (page = null) – bez náhradního odkazu se položka vynechá
    const href = item.page?.permalink ?? item.url;
    if (href) {
      menus[item.menu].push({ id: item.id, label: item.label, href });
    }
  }
  return menus;
}
