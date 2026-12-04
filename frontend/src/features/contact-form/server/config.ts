import { z } from "zod";

// Konfigurace odesílání formuláře frontendem (projekt bez backendu, docker-compose.yml). Validuje se
// až při prvním odeslání jako src/lib/env.ts – `next build` běží bez runtime proměnných a chybějící
// e-mailová konfigurace nesmí shodit vykreslování stránek (povinné proměnné hlídá deploy.sh).
const baseUrl = z.url({ protocol: /^https?$/ }).transform((value) => value.replace(/\/+$/, ""));

const transportSchema = z.discriminatedUnion("EMAIL_BACKEND", [
  // Produkce: transakční API Brevo
  z.object({
    EMAIL_BACKEND: z.literal("brevo"),
    BREVO_API_KEY: z.string().min(1, "EMAIL_BACKEND=brevo vyžaduje BREVO_API_KEY"),
  }),
  // Lokálně a v E2E: HTTP API Mailpitu (http://<slug>_mailpit:8025)
  z.object({ EMAIL_BACKEND: z.literal("mailpit"), MAILPIT_URL: baseUrl }),
]);

const formsEnvSchema = z
  .object({
    MAIL_FROM: z.email(),
    MAIL_FROM_NAME: z.string().min(1).default("Web"),
    // Záložní příjemce: formulář bez provozovny, nedostupný Directus nebo provozovna bez e-mailu
    CONTACT_EMAIL_TO: z.email(),
    // Pár s TURNSTILE_SITE_KEY; prázdné = Turnstile vypnutý (jen honeypot a rate limit)
    TURNSTILE_SECRET_KEY: z.string().default(""),
  })
  .and(transportSchema);

export type FormsConfig = z.infer<typeof formsEnvSchema>;

export function parseFormsEnv(source: Record<string, string | undefined>): FormsConfig {
  const result = formsEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Neplatná konfigurace formuláře:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

let cached: FormsConfig | undefined;

export function getFormsConfig(): FormsConfig {
  cached ??= parseFormsEnv(process.env);
  return cached;
}

export function resetFormsConfigCache(): void {
  cached = undefined;
}
