import { afterEach, describe, expect, it, vi } from "vitest";

import { getEnv, isIndexable, parseEnv, resetEnvCache } from "./env";

const VALID = {
  SITE_URL: "https://example.cz/",
  SITE_ENV: "production",
  DIRECTUS_INTERNAL_URL: "http://acme_directus:8055",
  DIRECTUS_PUBLIC_URL: "https://cms.example.cz",
  DIRECTUS_READ_TOKEN: "r".repeat(32),
  REVALIDATION_SECRET: "a".repeat(32),
};

describe("parseEnv", () => {
  it("odstraní koncová lomítka z URL a nepovinné hodnoty nechá prázdné", () => {
    const env = parseEnv({ ...VALID, SENTRY_DSN: "", GTM_ID: "" });

    expect(env.SITE_URL).toBe("https://example.cz");
    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.GTM_ID).toBeUndefined();
  });

  it("přijme Sentry DSN a GTM ID", () => {
    const env = parseEnv({ ...VALID, SENTRY_DSN: "https://key@o1.ingest.sentry.io/1", GTM_ID: "GTM-AB12CD" });

    expect(env.SENTRY_DSN).toBe("https://key@o1.ingest.sentry.io/1");
    expect(env.GTM_ID).toBe("GTM-AB12CD");
  });

  it.each([
    ["chybějící SITE_URL", { SITE_URL: undefined }, "SITE_URL"],
    ["neznámé prostředí", { SITE_ENV: "dev" }, "SITE_ENV"],
    ["URL bez http(s)", { DIRECTUS_PUBLIC_URL: "ftp://cms.example.cz" }, "DIRECTUS_PUBLIC_URL"],
    ["krátký secret", { REVALIDATION_SECRET: "short" }, "REVALIDATION_SECRET"],
    ["krátký token Directusu", { DIRECTUS_READ_TOKEN: "short" }, "DIRECTUS_READ_TOKEN"],
    ["špatné GTM ID", { GTM_ID: "UA-123" }, "GTM_ID"],
  ])("odmítne %s", (_case, override, field) => {
    expect(() => parseEnv({ ...VALID, ...override })).toThrow(field);
  });
});

describe("getEnv", () => {
  afterEach(() => {
    resetEnvCache();
  });

  it("validuje process.env až při prvním volání a výsledek si pamatuje", () => {
    for (const [key, value] of Object.entries(VALID)) {
      vi.stubEnv(key, value);
    }
    const first = getEnv();
    vi.stubEnv("SITE_ENV", "staging");

    expect(getEnv()).toBe(first);
    expect(first.SITE_ENV).toBe("production");
  });

  it("selže s popisem chyb, když proměnné chybí", () => {
    vi.stubEnv("SITE_URL", "");

    expect(() => getEnv()).toThrow("Neplatná konfigurace prostředí");
  });
});

describe("isIndexable", () => {
  it("indexovat se smí jen produkce", () => {
    expect(isIndexable("production")).toBe(true);
    expect(isIndexable("staging")).toBe(false);
    expect(isIndexable("local")).toBe(false);
  });
});
