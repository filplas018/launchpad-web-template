"use client";

import type { ImageLoaderProps } from "next/image";

import { presetKey } from "./image-presets";

// Globální loader pro next/image (next.config.ts → images.loaderFile). `src` je plná URL assetu
// sestavená na serveru z runtime proměnné DIRECTUS_PUBLIC_URL, loader jen vybere preset transformace
// Directusu podle šířky (image-presets.ts) – doména CMS se tak nezapéká do bundlu a Next image
// optimizer se nepoužívá. Kvalitu a formát určuje preset.
export default function directusImageLoader({ src, width }: ImageLoaderProps): string {
  // Statické soubory z /public nechává beze změny
  if (src.startsWith("/")) {
    return src;
  }
  const url = new URL(src);
  url.searchParams.set("key", presetKey(width));
  return url.toString();
}
