import type { NextConfig } from "next";

import { DEVICE_SIZES, IMAGE_SIZES } from "./src/lib/directus/image-presets";

// Image se builduje jednou v CI pro všechna prostředí – sem nepatří nic, co se mezi prostředími liší
// (domény, URL, NEXT_PUBLIC_*). Runtime konfigurace se čte z process.env za běhu (src/lib/env.ts).
const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Soubory AGENTS.md generované `next dev` do repa nepatří.
  agentRules: false,
  images: {
    // Obrázky transformuje Directus podle presetů (/assets/<id>?key=web-<šířka>), Next image optimizer
    // se nepoužívá. Šířky = presety Directusu (src/lib/directus/image-presets.ts).
    // Loader dostává plnou URL assetu sestavenou na serveru, takže nepotřebuje znát doménu CMS.
    loader: "custom",
    loaderFile: "./src/lib/directus/image-loader.ts",
    deviceSizes: DEVICE_SIZES,
    imageSizes: IMAGE_SIZES,
  },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
