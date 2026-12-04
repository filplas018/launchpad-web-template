import { afterEach, describe, expect, it, vi } from "vitest";

import { getFormsConfig, parseFormsEnv, resetFormsConfigCache } from "./config";

const COMMON = { MAIL_FROM: "web@example.cz", CONTACT_EMAIL_TO: "info@example.cz" };

afterEach(() => {
  resetFormsConfigCache();
});

describe("parseFormsEnv", () => {
  it("Brevo s výchozím jménem odesílatele a vypnutým Turnstile", () => {
    expect(parseFormsEnv({ ...COMMON, EMAIL_BACKEND: "brevo", BREVO_API_KEY: "key" })).toEqual({
      ...COMMON,
      EMAIL_BACKEND: "brevo",
      BREVO_API_KEY: "key",
      MAIL_FROM_NAME: "Web",
      TURNSTILE_SECRET_KEY: "",
    });
  });

  it("Mailpit: URL bez koncového lomítka", () => {
    const config = parseFormsEnv({ ...COMMON, EMAIL_BACKEND: "mailpit", MAILPIT_URL: "http://acme_mailpit:8025/" });

    expect(config).toMatchObject({ EMAIL_BACKEND: "mailpit", MAILPIT_URL: "http://acme_mailpit:8025" });
  });

  it.each([
    ["Brevo bez klíče", { ...COMMON, EMAIL_BACKEND: "brevo", BREVO_API_KEY: "" }, "BREVO_API_KEY"],
    ["Mailpit bez URL", { ...COMMON, EMAIL_BACKEND: "mailpit" }, "MAILPIT_URL"],
    ["neznámý EMAIL_BACKEND", { ...COMMON, EMAIL_BACKEND: "smtp" }, "EMAIL_BACKEND"],
    ["neplatný odesílatel", { ...COMMON, MAIL_FROM: "web", EMAIL_BACKEND: "brevo", BREVO_API_KEY: "k" }, "MAIL_FROM"],
    ["chybí záložní příjemce", { MAIL_FROM: "web@example.cz", EMAIL_BACKEND: "brevo", BREVO_API_KEY: "k" }, "CONTACT_EMAIL_TO"],
  ])("%s → chyba s názvem proměnné", (_, source, variable) => {
    expect(() => parseFormsEnv(source)).toThrow(variable);
  });
});

describe("getFormsConfig", () => {
  it("čte process.env jednou a výsledek drží", () => {
    vi.stubEnv("MAIL_FROM", COMMON.MAIL_FROM);
    vi.stubEnv("CONTACT_EMAIL_TO", COMMON.CONTACT_EMAIL_TO);
    vi.stubEnv("EMAIL_BACKEND", "brevo");
    vi.stubEnv("BREVO_API_KEY", "first");
    const first = getFormsConfig();
    vi.stubEnv("BREVO_API_KEY", "second");

    expect(getFormsConfig()).toBe(first);
    expect(first).toMatchObject({ BREVO_API_KEY: "first" });
  });
});
