import { defineConfig, devices } from "@playwright/test";

// Testy běží proti celé kompozici za Caddy (stejné směrování /api, /internal a cms. jako v produkci).
// Lokální Caddy i CI používají vlastní CA → ignoreHTTPSErrors.
export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://launchpad.localhost",
    ignoreHTTPSErrors: true,
    locale: "cs-CZ",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
