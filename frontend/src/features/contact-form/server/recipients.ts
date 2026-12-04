import { z } from "zod";

// Příjemce formuláře: e-mail provozovny z Directusu (kolekce `locations`) vybrané v bloku formuláře.
// Čte se při každém odeslání. Formulář bez provozovny, nedostupný Directus, chyba (i 403/404
// u neznámé či nepublikované provozovny) nebo provozovna bez platného e-mailu → záložní adresa
// (CONTACT_EMAIL_TO). Prohlížeč posílá jen ID provozovny, nikdy adresu.

// Directus je ve stejné síti – dlouhé čekání by zdrželo odpověď formuláře, záloha je po ruce
const TIMEOUT_MS = 3000;

const locationSchema = z.object({ data: z.object({ email: z.email() }) });

/** Directus uvnitř proxy-net (DIRECTUS_INTERNAL_URL) a token uživatele „Web – čtení“. */
export type DirectusAccess = { url: string; token: string };

export async function resolveRecipient(
  directus: DirectusAccess,
  locationId: number | null,
  fallback: string,
): Promise<string> {
  if (locationId === null) {
    return fallback;
  }
  const result = await fetchEmail(directus, locationId);
  if (result.email) {
    return result.email;
  }
  // Do logu jen ID provozovny a důvod – nikdy adresa ani obsah odpovědi
  console.warn("contact_recipient_fallback", { location_id: locationId, reason: result.failure });
  return fallback;
}

async function fetchEmail(directus: DirectusAccess, locationId: number): Promise<{ email?: string; failure?: string }> {
  // Role „Web – čtení“ vidí jen publikované provozovny (ostatní 403)
  let response: Response;
  try {
    response = await fetch(`${directus.url}/items/locations/${locationId}?fields=email`, {
      headers: { Authorization: `Bearer ${directus.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { failure: "connection" };
  }
  if (!response.ok) {
    return { failure: `HTTP ${response.status}` };
  }
  const location = locationSchema.safeParse(await response.json().catch(() => undefined));
  return location.success ? { email: location.data.data.email } : { failure: "missing_email" };
}
