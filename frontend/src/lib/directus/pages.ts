import type {
  BlockArticle,
  BlockContact,
  BlockContactsItem,
  BlockCta,
  BlockFaq,
  BlockFeatureBand,
  BlockForm,
  BlockHero,
  BlockImageText,
  BlockLocation,
  BlockService,
  BlockStat,
  BlockStep,
  BlockText,
  BlockTile,
  BlockTilesItem,
  Page as RawPage,
} from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { fileUrl, type FileReference, withImageUrls, type WithImageUrls } from "./assets";
import { fetchItems } from "./client";
import { LOCATION_FIELDS, type LocationItem } from "./collections";

// Stránky webu (kolekce `pages`) se skládají z bloků – vazba Many-to-Any přes `pages_blocks`.
// Každý typ bloku je vlastní kolekce v Directusu a vlastní komponenta (src/features/page-builder).
export const BLOCK_COLLECTIONS = [
  "block_hero",
  "block_text",
  "block_stats",
  "block_services",
  "block_tiles",
  "block_image_text",
  "block_feature_band",
  "block_steps",
  "block_faq",
  "block_locations",
  "block_contacts",
  "block_form",
  "block_cta",
  "block_articles",
] as const;

export type BlockCollection = (typeof BLOCK_COLLECTIONS)[number];

/** Dlaždice bloku Fotodlaždice (O2M `block_tiles.tiles`) s veřejnou URL fotky. */
export type TileItem = WithImageUrls<Pick<BlockTilesItem, "id" | "title" | "text" | "image">, "image">;
type RawTile = Pick<BlockTilesItem, "id" | "sort" | "title" | "text" | "image">;

const CONTACT_FIELDS = [
  "id",
  "name",
  "position",
  "phone",
  "email",
  "photo",
  "silhouette",
] as const satisfies readonly (keyof BlockContactsItem)[];
/** Osoba bloku Kontaktní osoby (O2M `block_contacts.contacts`) s veřejnou URL fotky. */
export type ContactItem = WithImageUrls<Pick<BlockContactsItem, (typeof CONTACT_FIELDS)[number]>, "photo">;
type RawContact = Pick<BlockContactsItem, (typeof CONTACT_FIELDS)[number] | "sort">;

export type BlockItems = {
  block_hero: WithImageUrls<BlockHero, "image">;
  block_text: Omit<BlockText, "location"> & { location: LocationItem | null };
  block_stats: BlockStat;
  block_services: BlockService;
  block_tiles: Omit<BlockTile, "tiles"> & { tiles: TileItem[] };
  block_image_text: WithImageUrls<BlockImageText, "image">;
  block_feature_band: WithImageUrls<BlockFeatureBand, "image">;
  block_steps: BlockStep;
  block_faq: BlockFaq;
  block_locations: BlockLocation;
  block_contacts: Omit<BlockContact, "contacts"> & { contacts: ContactItem[] };
  block_form: Omit<BlockForm, "location"> & { location: LocationItem | null };
  block_cta: BlockCta;
  block_articles: BlockArticle;
};

/** Blok stránky: `collection` určuje typ a tím i tvar `item`. */
export type PageBlock = { [C in BlockCollection]: { id: number; collection: C; item: BlockItems[C] } }[BlockCollection];

export type Page = Pick<RawPage, "id" | "title" | "permalink" | "seo_title" | "seo_description"> & {
  seo_image: string | null;
  blocks: PageBlock[];
};

type RawBlock = { id: number; collection: string | null; item: Record<string, unknown> | null };
type RawPageWithBlocks = Omit<RawPage, "blocks" | "seo_image"> & { seo_image?: FileReference; blocks?: RawBlock[] };

// Bloky s polem `image` (soubor → veřejná URL)
const IMAGE_BLOCKS: Partial<Record<BlockCollection, true>> = {
  block_hero: true,
  block_image_text: true,
  block_feature_band: true,
};

function isBlockCollection(collection: string | null): collection is BlockCollection {
  return (BLOCK_COLLECTIONS as readonly (string | null)[]).includes(collection);
}

// Blok neznámého typu (nová kolekce v CMS bez komponenty) nebo smazaná položka se přeskočí – stránka se vykreslí.
export function mapBlock(publicUrl: string, block: RawBlock): PageBlock | null {
  if (!isBlockCollection(block.collection) || !block.item) {
    return null;
  }
  let item = IMAGE_BLOCKS[block.collection] ? withImageUrls(publicUrl, block.item, ["image"]) : block.item;
  if (block.collection === "block_tiles") {
    const tiles = ((item.tiles ?? []) as RawTile[])
      .toSorted(bySort)
      .map(({ id, title, text, image }) => withImageUrls(publicUrl, { id, title, text, image }, ["image"]));
    item = { ...item, tiles };
  }
  if (block.collection === "block_contacts") {
    const contacts = ((item.contacts ?? []) as RawContact[])
      .toSorted(bySort)
      .map(({ sort: _sort, ...contact }) => withImageUrls(publicUrl, contact, ["photo"]));
    item = { ...item, contacts };
  }
  return { id: block.id, collection: block.collection, item } as PageBlock;
}

// Pořadí položek bloku z přetažení v CMS (sort); nově přidané bez pořadí na konec
function bySort(a: { id: number; sort?: number | null }, b: { id: number; sort?: number | null }): number {
  return (a.sort ?? Infinity) - (b.sort ?? Infinity) || a.id - b.id;
}

// Adresa stránky z URL: [] / undefined → "/", ["o-nas", "tym"] → "/o-nas/tym"
export function toPermalink(segments: string[] | undefined): string {
  return `/${(segments ?? []).join("/")}`;
}

// Stejné pravidlo jako validace pole Adresa v CMS – jiné adresy se v Directusu vůbec nehledají
// (náhodné URL od botů tak nevytváří záznamy v datové cache).
// /sluzby/… a /blog/… patří šablonám služby a článku (app/sluzby/[slug], app/blog/[slug]).
const PERMALINK_PATTERN = /^\/(?!(sluzby|blog)\/)([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*)?$/;

export function isValidPermalink(permalink: string): boolean {
  return permalink.length <= 200 && PERMALINK_PATTERN.test(permalink);
}

const PUBLISHED = { "filter[status][_eq]": "published" };
// Stránku obnoví změna stránky, pořadí bloků, kteréhokoliv bloku, dlaždice, kontaktní osoby i provozovny v bloku
const PAGE_TAGS = ["pages", "pages_blocks", ...BLOCK_COLLECTIONS, "block_tiles_items", "block_contacts_items", "locations"];

export async function getPageByPermalink(permalink: string): Promise<Page | null> {
  if (!isValidPermalink(permalink)) {
    return null;
  }
  const env = await getRuntimeEnv();
  const fields = [
    "id",
    "title",
    "permalink",
    "seo_title",
    "seo_description",
    "seo_image",
    "blocks.id",
    "blocks.collection",
    ...BLOCK_COLLECTIONS.map((collection) => `blocks.item:${collection}.*`),
    ...["id", "sort", "title", "text", "image"].map((field) => `blocks.item:block_tiles.tiles.${field}`),
    ...[...CONTACT_FIELDS, "sort"].map((field) => `blocks.item:block_contacts.contacts.${field}`),
    ...LOCATION_FIELDS.flatMap((field) => [
      `blocks.item:block_text.location.${field}`,
      `blocks.item:block_form.location.${field}`,
    ]),
  ];
  const [page] = await fetchItems<RawPageWithBlocks>(
    env.DIRECTUS_INTERNAL_URL,
    "pages",
    {
      fields: fields.join(","),
      ...PUBLISHED,
      "filter[permalink][_eq]": permalink,
      // Pořadí z přetažení v CMS; bloky bez pořadí (nikdy nepřetažené) podle vzniku, ne náhodně
      "deep[blocks][_sort]": "sort,id",
      limit: "1",
    },
    PAGE_TAGS,
  );
  if (!page) {
    return null;
  }
  const blocks = (page.blocks ?? []).flatMap((block) => mapBlock(env.DIRECTUS_PUBLIC_URL, block) ?? []);
  return {
    id: page.id,
    title: page.title,
    permalink: page.permalink,
    seo_title: page.seo_title,
    seo_description: page.seo_description,
    seo_image: fileUrl(env.DIRECTUS_PUBLIC_URL, page.seo_image),
    blocks,
  };
}

/** Adresy všech publikovaných stránek (sitemap). */
export async function getPagePermalinks(): Promise<{ permalink: string }[]> {
  const env = await getRuntimeEnv();
  return fetchItems(env.DIRECTUS_INTERNAL_URL, "pages", { fields: "permalink", ...PUBLISHED, sort: "sort,id", limit: "-1" });
}
