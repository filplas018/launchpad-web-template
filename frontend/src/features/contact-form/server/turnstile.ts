import { z } from "zod";

// Cloudflare Turnstile: ověření tokenu z widgetu formuláře přes siteverify (README kap. 1).
// Odmítnutý token (bot, prošlý nebo už použitý token) = `false` → 403. Nedostupný Cloudflare nebo
// chybný secret = TurnstileUnavailable → 503 a Sentry: ochrana se neobchází (fail-closed).
export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;
// Chybný nebo chybějící secret je chyba konfigurace serveru, ne podezřelý odesílatel
const CONFIG_ERROR_CODES = ["missing-input-secret", "invalid-input-secret"];

const siteverifySchema = z.object({
  success: z.boolean(),
  "error-codes": z.array(z.string()).default([]),
});

export class TurnstileUnavailable extends Error {
  override name = "TurnstileUnavailable";
}

export async function verifyTurnstile(secret: string, token: string, remoteIp: string | null): Promise<boolean> {
  if (!token) {
    return false;
  }
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) {
    body.set("remoteip", remoteIp);
  }
  let response: Response;
  try {
    response = await fetch(SITEVERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    throw new TurnstileUnavailable("spojení selhalo", { cause: error });
  }
  if (!response.ok) {
    throw new TurnstileUnavailable(`HTTP ${response.status}`);
  }
  const result = siteverifySchema.safeParse(await response.json().catch(() => undefined));
  if (!result.success) {
    throw new TurnstileUnavailable("neplatná odpověď");
  }
  const codes = result.data["error-codes"];
  if (codes.some((code) => CONFIG_ERROR_CODES.includes(code))) {
    throw new TurnstileUnavailable(codes.join(", "));
  }
  return result.data.success;
}
