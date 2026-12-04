import type { NextConfig } from "next";

// Image se builduje jednou v CI pro všechna prostředí – sem nepatří nic, co se mezi prostředími liší
// (domény, URL, NEXT_PUBLIC_*). Runtime konfigurace se čte z process.env za běhu (src/lib/env.ts).
const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Soubory AGENTS.md generované `next dev` do repa nepatří.
  agentRules: false,
  images: {
    // Obrázky transformuje Directus (/assets/<id>?width=…&format=webp), Next image optimizer se nepoužívá.
    // Loader dostává plnou URL assetu sestavenou na serveru, takže nepotřebuje znát doménu CMS.
    loader: "custom",
    loaderFile: "./src/lib/directus/image-loader.ts",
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
