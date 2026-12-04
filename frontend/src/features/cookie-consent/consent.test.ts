import { describe, expect, it } from "vitest";

import { CONSENT_VERSION, isRevoked, parseConsent, serializeConsent, toConsentState } from "./consent";

const SAVED_AT = new Date("2026-05-01T12:00:00Z");
const valid = { version: CONSENT_VERSION, analytics: true, marketing: true, updatedAt: SAVED_AT.toISOString() };

describe("parseConsent / serializeConsent", () => {
  it("uloženou volbu přečte zpět i s verzí a časem", () => {
    const raw = serializeConsent({ analytics: true, marketing: false }, SAVED_AT);

    expect(JSON.parse(raw)).toEqual({
      analytics: true,
      marketing: false,
      version: CONSENT_VERSION,
      updatedAt: "2026-05-01T12:00:00.000Z",
    });
    expect(parseConsent(raw, SAVED_AT)).toEqual({ analytics: true, marketing: false });
  });

  it("souhlas platí 12 měsíců, pak se lišta zeptá znovu", () => {
    const raw = serializeConsent({ analytics: true, marketing: true }, SAVED_AT);

    expect(parseConsent(raw, new Date("2027-05-01T12:00:00Z"))).toEqual({ analytics: true, marketing: true });
    expect(parseConsent(raw, new Date("2027-05-01T12:00:01Z"))).toBeNull();
  });

  it.each([
    ["nic neuloženo", null],
    ["poškozený JSON", "{"],
    ["JSON null", "null"],
    ["starší verze", JSON.stringify({ ...valid, version: CONSENT_VERSION - 1 })],
    ["chybí kategorie", JSON.stringify({ ...valid, marketing: undefined })],
    ["nečíselná hodnota", JSON.stringify({ ...valid, analytics: "yes" })],
    ["chybí čas uložení", JSON.stringify({ ...valid, updatedAt: undefined })],
    ["neplatný čas uložení", JSON.stringify({ ...valid, updatedAt: "včera" })],
  ])("%s → uživatel ještě nerozhodl", (_case, raw) => {
    expect(parseConsent(raw, SAVED_AT)).toBeNull();
  });
});

describe("isRevoked", () => {
  it.each([
    ["bez předchozí volby", null, { analytics: false, marketing: false }, false],
    ["přidání kategorie", { analytics: false, marketing: false }, { analytics: true, marketing: false }, false],
    ["beze změny", { analytics: true, marketing: true }, { analytics: true, marketing: true }, false],
    ["odebrání analytiky", { analytics: true, marketing: false }, { analytics: false, marketing: false }, true],
    ["odebrání marketingu", { analytics: true, marketing: true }, { analytics: true, marketing: false }, true],
  ])("%s → %s", (_case, previous, next, expected) => {
    expect(isRevoked(previous, next)).toBe(expected);
  });
});

describe("toConsentState", () => {
  it("Analytika řídí analytics_storage, Marketing všechny reklamní signály Consent Mode v2", () => {
    expect(toConsentState({ analytics: true, marketing: false })).toEqual({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(toConsentState({ analytics: false, marketing: true })).toEqual({
      analytics_storage: "denied",
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "granted",
    });
  });
});
