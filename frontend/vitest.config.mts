import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Výchozí prostředí je node (lib, route logika); testy komponent a hooků si jsdom zapnou
    // komentářem `// @vitest-environment jsdom`.
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    coverage: {
      provider: "v8",
      // Gate 100 % (README – Architektura, bod 3): hooky, src/lib, logika feature modulů
      // a komponenty s větvením. Mimo gate: vygenerované typy, page/layout/route wrappery, configy
      // – ty pokrývají E2E testy Playwright.
      include: [
        "src/**/use*.ts",
        "src/lib/**/*.ts",
        "src/features/**/*.ts",
        "src/features/contact-form/index.tsx",
        "src/features/cookie-consent/index.tsx",
        "src/features/page-builder/index.tsx",
        "src/features/promo-banner/index.tsx",
        "src/components/ArticleCard/index.tsx",
        "src/components/ArticleList/index.tsx",
        "src/components/ContactCards/index.tsx",
        "src/components/ImageTiles/index.tsx",
        "src/components/LocationCard/index.tsx",
        "src/components/Section/index.tsx",
        "src/components/ServiceIcon/index.tsx",
        "src/components/SiteHeader/index.tsx",
        "src/components/SiteHeader/navigation.ts",
      ],
      exclude: ["src/generated/**", "src/**/*.test.{ts,tsx}"],
      reporter: ["text", "html"],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});
