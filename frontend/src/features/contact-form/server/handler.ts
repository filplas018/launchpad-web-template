import { z } from "zod";

import { type ContactResponse, contactSchema } from "../schema";
import type { FormsConfig } from "./config";
import type { EmailMessage, EmailSender } from "./email";
import { clientIp, type RateLimiter } from "./rate-limit";
import { type DirectusAccess, resolveRecipient } from "./recipients";
import { verifyTurnstile } from "./turnstile";

// Kontaktní formulář v projektu bez backendu (route src/app/api/forms/contact): rate limit →
// validace → honeypot → Turnstile → e-mail příjemci z bloku formuláře. Zpráva se nikam neukládá,
// doručí ji jen e-mail – selhání odeslání proto odesílatel vidí (502) a může to zkusit znovu nebo
// zavolat. Stejné odpovědi jako backend (app/modules/forms), prohlížeč je nerozliší.

// 5 odeslání za minutu z jedné IP (README kap. 1)
export const CONTACT_RATE_LIMIT = 5;
export const CONTACT_RATE_WINDOW_MS = 60_000;
export const NOTIFICATION_SUBJECT = "Nová zpráva z webu";

const DETAIL = {
  rateLimited: "Příliš mnoho požadavků, zkuste to prosím znovu za chvíli.",
  invalid: "Neplatný formulář.",
  verificationFailed: "Ověření, že nejste robot, se nezdařilo. Zkuste to prosím znovu.",
  verificationUnavailable: "Ověření, že nejste robot, je dočasně nedostupné.",
  sendFailed: "Zprávu se nepodařilo odeslat.",
};

// Stejná pravidla jako formulář v prohlížeči; chybějící nepovinná pole dostanou výchozí hodnotu
export const contactRequestSchema = contactSchema.extend({
  location_id: contactSchema.shape.location_id.default(null),
  phone: contactSchema.shape.phone.default(""),
  website: contactSchema.shape.website.default(""),
  // Token Cloudflare má nejvýš 2048 znaků (dokumentace siteverify)
  turnstile_token: z.string().max(2048).default(""),
});

type ContactForm = z.output<typeof contactRequestSchema>;

export type ContactDeps = {
  config: FormsConfig;
  rateLimiter: RateLimiter;
  /** Directus uvnitř proxy-net a jeho token jen pro čtení – odtud se čte e-mail provozovny. */
  directus: DirectusAccess;
  sendEmail: EmailSender;
  /** Sentry – výpadek Turnstile nebo e-mailu. */
  reportError: (error: unknown) => void;
};

export function buildNotification(form: ContactForm, recipient: string): EmailMessage {
  const lines = [`Jméno: ${form.name}`, `E-mail: ${form.email}`];
  if (form.phone) {
    lines.push(`Telefon: ${form.phone}`);
  }
  return {
    to: recipient,
    subject: NOTIFICATION_SUBJECT,
    text: `${lines.join("\n")}\n\n${form.message}\n`,
    // Odpověď z poštovního klienta jde rovnou odesílateli formuláře
    replyTo: form.email,
  };
}

const detail = (text: string, status: number, headers?: HeadersInit) =>
  Response.json({ detail: text }, { status, headers });

// Do logu jde jen ID provozovny a název chyby – nikdy jméno, e-mail, telefon ani text zprávy (README kap. 4)
export async function handleContact(request: Request, deps: ContactDeps): Promise<Response> {
  const ip = clientIp(request.headers);
  const retryAfter = deps.rateLimiter.hit(ip);
  if (retryAfter !== null) {
    return detail(DETAIL.rateLimited, 429, { "Retry-After": String(retryAfter) });
  }

  const parsed = contactRequestSchema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) {
    return detail(DETAIL.invalid, 422);
  }
  const form = parsed.data;

  // Honeypot před Turnstile: zjevný bot dostane úspěch hned, bez dotazu na Cloudflare
  if (form.website !== "") {
    return Response.json({ status: "ok" } satisfies ContactResponse);
  }

  const secret = deps.config.TURNSTILE_SECRET_KEY;
  if (secret) {
    let verified: boolean;
    try {
      verified = await verifyTurnstile(secret, form.turnstile_token, ip === "unknown" ? null : ip);
    } catch (error) {
      // TurnstileUnavailable: výpadek Cloudflare nebo chybný secret – ochrana se neobchází
      console.error("turnstile_unavailable", error);
      deps.reportError(error);
      return detail(DETAIL.verificationUnavailable, 503);
    }
    if (!verified) {
      return detail(DETAIL.verificationFailed, 403);
    }
  }

  const recipient = await resolveRecipient(deps.directus, form.location_id, deps.config.CONTACT_EMAIL_TO);
  try {
    await deps.sendEmail(buildNotification(form, recipient));
  } catch (error) {
    // EmailSendError (výpadek Brevo/Mailpitu) – zpráva bez adres a obsahu e-mailu
    console.error("contact_notification_failed", { location_id: form.location_id }, error);
    deps.reportError(error);
    return detail(DETAIL.sendFailed, 502);
  }
  return Response.json({ status: "ok" } satisfies ContactResponse);
}
