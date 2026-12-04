"use client";

import type { ImageLoaderProps } from "next/image";

const DEFAULT_QUALITY = 75;

// Globální loader pro next/image (next.config.ts → images.loaderFile). `src` je plná URL assetu
// sestavená na serveru z runtime proměnné DIRECTUS_PUBLIC_URL, loader jen přidá transformace
// Directusu – doména CMS se tak nezapéká do bundlu a Next image optimizer se nepoužívá.
export default function directusImageLoader({ src, width, quality }: ImageLoaderProps): string {
  // Statické soubory z /public nechává beze změny
  if (src.startsWith("/")) {
    return src;
  }
  const url = new URL(src);
  url.searchParams.set("width", String(width));
  url.searchParams.set("quality", String(quality ?? DEFAULT_QUALITY));
  url.searchParams.set("format", "webp");
  url.searchParams.set("withoutEnlargement", "true");
  return url.toString();
}
