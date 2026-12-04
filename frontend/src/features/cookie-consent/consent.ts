export type ConsentChoice = {
  analytics: boolean;
  marketing: boolean;
};

type StoredConsent = ConsentChoice & { version: number; updatedAt: string };

// Zvýšení verze (např. po přidání nové kategorie nebo změně zpracovatelů) vynutí nový dotaz na souhlas.
export const CONSENT_VERSION = 1;
export const CONSENT_STORAGE_KEY = "cookie-consent";
// Událost pro znovuotevření nastavení odkudkoliv na stránce (odkaz v patičce)
export const OPEN_SETTINGS_EVENT = "cookie-consent:open";
// localStorage v aktuální záložce událost `storage` nevyvolá – změnu oznamujeme vlastní událostí
export const CONSENT_CHANGE_EVENT = "cookie-consent:change";

export const DENIED_ALL: ConsentChoice = { analytics: false, marketing: false };
export const GRANTED_ALL: ConsentChoice = { analytics: true, marketing: true };
// Souhlas platí 12 měsíců, pak se lišta zeptá znovu (praxe dozorových úřadů, např. CNIL: nejvýš 13 měsíců).
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

// Uložená volba z localStorage; neplatná, starší verze nebo prošlá = uživatel ještě nerozhodl.
export function parseConsent(raw: string | null, now: Date): ConsentChoice | null {
  let stored: Partial<StoredConsent> | null;
  try {
    stored = JSON.parse(raw ?? "null") as Partial<StoredConsent> | null;
  } catch {
    return null;
  }
  if (
    stored?.version !== CONSENT_VERSION ||
    typeof stored.analytics !== "boolean" ||
    typeof stored.marketing !== "boolean"
  ) {
    return null;
  }
  // Neplatné datum (NaN) neprojde porovnáním → nový dotaz
  const age = now.getTime() - Date.parse(stored.updatedAt ?? "");
  if (!(age <= CONSENT_MAX_AGE_MS)) {
    return null;
  }
  return { analytics: stored.analytics, marketing: stored.marketing };
}

/** Odvolal uživatel souhlas s kategorií, kterou předtím povolil? */
export function isRevoked(previous: ConsentChoice | null, next: ConsentChoice): boolean {
  return Boolean((previous?.analytics && !next.analytics) || (previous?.marketing && !next.marketing));
}

export function serializeConsent(choice: ConsentChoice, now: Date): string {
  const stored: StoredConsent = { ...choice, version: CONSENT_VERSION, updatedAt: now.toISOString() };
  return JSON.stringify(stored);
}

type ConsentValue = "granted" | "denied";

export type ConsentState = {
  analytics_storage: ConsentValue;
  ad_storage: ConsentValue;
  ad_user_data: ConsentValue;
  ad_personalization: ConsentValue;
};

// Google Consent Mode v2: Analytika → analytics_storage, Marketing → reklamní signály.
export function toConsentState({ analytics, marketing }: ConsentChoice): ConsentState {
  const ads: ConsentValue = marketing ? "granted" : "denied";
  return {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
  };
}
