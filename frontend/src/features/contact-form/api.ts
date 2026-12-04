import { CONTACT_ENDPOINT, type ContactRequest, type ContactResponse } from "./schema";

export type SubmitResult = "success" | "rate-limited" | "verification-failed" | "error";

// Prohlížeč posílá formulář přímo na /api/forms/contact přes Caddy – rate limit tak vidí IP klienta
// (X-Forwarded-For), ne IP kontejneru frontendu.
export async function submitContact(body: ContactRequest): Promise<SubmitResult> {
  try {
    const response = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 429) {
      return "rate-limited";
    }
    // Server odmítl token Cloudflare Turnstile (bot, prošlý nebo už použitý token)
    if (response.status === 403) {
      return "verification-failed";
    }
    if (!response.ok) {
      return "error";
    }
    const data = (await response.json()) as ContactResponse;
    return data.status === "ok" ? "success" : "error";
  } catch {
    return "error";
  }
}
