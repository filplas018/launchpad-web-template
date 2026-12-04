import { z } from "zod";

// Prázdná hodnota z .env / compose (`SENTRY_DSN=`) znamená „nenastaveno“.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

// URL bez koncového lomítka, aby šla bezpečně skládat s cestami (`${url}/assets/…`).
const baseUrl = z.url({ protocol: /^https?$/ }).transform((value) => value.replace(/\/+$/, ""));

export const siteEnvironments = ["production", "staging", "local"] as const;
export type SiteEnvironment = (typeof siteEnvironments)[number];

const envSchema = z.object({
  SITE_URL: baseUrl,
  SITE_ENV: z.enum(siteEnvironments),
  DIRECTUS_INTERNAL_URL: baseUrl,
  DIRECTUS_PUBLIC_URL: baseUrl,
  // Token uživatele „Web – čtení“ (cms/access/web-reader.mjs) – veřejná role Directusu vidí jen obrázky a videa
  DIRECTUS_READ_TOKEN: z.string().min(32, "DIRECTUS_READ_TOKEN musí mít alespoň 32 znaků"),
  REVALIDATION_SECRET: z.string().min(16, "REVALIDATION_SECRET musí mít alespoň 16 znaků"),
  SENTRY_DSN: optional(z.url()),
  GTM_ID: optional(z.string().regex(/^GTM-[A-Z0-9]+$/, "GTM_ID musí mít tvar GTM-XXXXXXX")),
  // Veřejný klíč widgetu Cloudflare Turnstile (pár s TURNSTILE_SECRET_KEY serveru); prázdné = vypnuto
  TURNSTILE_SITE_KEY: optional(z.string().min(1)),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Neplatná konfigurace prostředí:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

let cached: Env | undefined;

// Validace až při prvním použití za běhu: `next build` v CI běží bez runtime proměnných
// a stejný image se nasazuje do všech prostředí.
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

export function resetEnvCache(): void {
  cached = undefined;
}

export function isIndexable(siteEnv: SiteEnvironment): boolean {
  return siteEnv === "production";
}
