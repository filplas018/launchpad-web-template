import type { Metadata } from "next";

import { getSiteSettings } from "./directus/settings";
import { getRuntimeEnv } from "./runtime-env";
import { buildMetadata, type PageSeo } from "./seo";

type PageMetadataInput = Pick<PageSeo, "path" | "title" | "description" | "image" | "publishedTime">;

// generateMetadata stránek: kanonická URL z runtime SITE_URL, název webu a výchozí popis/obrázek z CMS.
export async function pageMetadata(input: PageMetadataInput): Promise<Metadata> {
  const [{ SITE_URL }, settings] = await Promise.all([getRuntimeEnv(), getSiteSettings()]);
  return buildMetadata({
    siteUrl: SITE_URL,
    siteName: settings.site_name,
    defaultDescription: settings.seo_description,
    defaultImage: settings.og_image,
    ...input,
  });
}
