import type { MetadataRoute } from "next";

import { getEnv, isIndexable } from "@/lib/env";

// SITE_ENV je běhová proměnná – bez force-dynamic by se robots.txt vyhodnotil jednou při buildu
// a stejný image by měl na stagingu i produkci stejná pravidla.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const { SITE_ENV, SITE_URL } = getEnv();
  if (!isIndexable(SITE_ENV)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
