import type { Metadata } from "next";

const SITE_LOCALE = "cs_CZ";

export type PageSeo = {
  siteUrl: string;
  /** Název webu z Nastavení webu v CMS – přidává se za titulek každé stránky. */
  siteName: string;
  /** Výchozí popis webu z CMS pro stránky bez vlastního popisu. */
  defaultDescription?: string | null;
  /** Výchozí obrázek pro sdílení z CMS pro stránky bez vlastního obrázku. */
  defaultImage?: string | null;
  /** Cesta stránky od kořene webu, např. `/sluzby/realizace`. */
  path: string;
  /** Bez titulku jde o úvodní stránku – použije se jen název webu. */
  title?: string | null;
  description?: string | null;
  /** Absolutní URL obrázku pro sdílení. */
  image?: string | null;
  publishedTime?: string | null;
};

export function buildMetadata({
  siteUrl,
  siteName,
  defaultDescription,
  defaultImage,
  path,
  title,
  description,
  image,
  publishedTime,
}: PageSeo): Metadata {
  const url = new URL(path, siteUrl).toString();
  const fullTitle = title ? `${title} | ${siteName}` : siteName;
  const summary = description || defaultDescription || undefined;
  const shareImage = image || defaultImage;
  const images = shareImage ? [{ url: shareImage }] : undefined;
  const shared = { url, title: fullTitle, description: summary, siteName, locale: SITE_LOCALE, images };

  return {
    metadataBase: new URL(siteUrl),
    title: fullTitle,
    description: summary,
    // Kanonická adresa vždy z SITE_URL (bez www), ne z hlavičky Host požadavku
    alternates: { canonical: url },
    openGraph: publishedTime
      ? { ...shared, type: "article", publishedTime }
      : { ...shared, type: "website" },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: fullTitle,
      description: summary,
      images,
    },
  };
}
