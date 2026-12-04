import type { Page, SiteSettings as RawSiteSettings } from "@/generated/directus";

import { getRuntimeEnv } from "../runtime-env";
import { withImageUrls, type WithImageUrls } from "./assets";
import { fetchSingleton } from "./client";
import { LOCATION_FIELDS, type LocationItem } from "./collections";

const COLLECTION = "site_settings";
const IMAGE_FIELDS = ["logo", "logo_inverted", "og_image"] as const satisfies readonly (keyof RawSiteSettings)[];

type PrivacyPage = Pick<Page, "permalink" | "title">;

type Relations = {
  privacy_page: PrivacyPage | null;
  /** Příjemce formuláře na stránce služby (a jeho kontakty vedle formuláře). */
  service_form_location: LocationItem | null;
};

export type SiteSettings = Omit<WithImageUrls<RawSiteSettings, (typeof IMAGE_FIELDS)[number]>, keyof Relations> &
  Relations;

export class MissingSiteSettingsError extends Error {
  constructor() {
    super("V Directusu chybí Nastavení webu (singleton site_settings) – spusťte make cms-seed nebo ho vyplňte.");
    this.name = "MissingSiteSettingsError";
  }
}

// Nastavení webu potřebuje každá stránka (logo, název, patička) – bez nich web nemá smysl vykreslit.
export async function getSiteSettings(): Promise<SiteSettings> {
  const env = await getRuntimeEnv();
  const settings = await fetchSingleton<Omit<RawSiteSettings, keyof Relations> & Relations>(
    env.DIRECTUS_INTERNAL_URL,
    COLLECTION,
    {
      fields: [
        "*",
        "privacy_page.permalink",
        "privacy_page.title",
        ...LOCATION_FIELDS.map((field) => `service_form_location.${field}`),
      ].join(","),
    },
    // Odkaz na stránku a provozovnu – jejich změna obnoví i nastavení
    [COLLECTION, "pages", "locations"],
  );
  if (!settings) {
    throw new MissingSiteSettingsError();
  }
  return withImageUrls(env.DIRECTUS_PUBLIC_URL, settings, IMAGE_FIELDS);
}
