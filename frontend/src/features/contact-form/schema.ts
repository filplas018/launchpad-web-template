import { z } from "zod";

export const CONTACT_ENDPOINT = "/api/forms/contact";

// Stejná omezení ověřuje znovu server na /api/forms/contact (backend, nebo route frontendu v projektu
// bez backendu).
export const contactSchema = z.object({
  // Provozovna vybraná v CMS u formuláře – server podle ní najde e-mail příjemce (null = záložní adresa)
  location_id: z.number().int().positive().nullable(),
  name: z.string().trim().min(1, "Vyplňte jméno.").max(120, "Jméno může mít nejvýše 120 znaků."),
  email: z.email("Zadejte platný e-mail."),
  phone: z.string().trim().max(40, "Telefon může mít nejvýše 40 znaků."),
  message: z.string().trim().min(1, "Napište zprávu.").max(5000, "Zpráva může mít nejvýše 5000 znaků."),
  // Honeypot – člověk pole nevidí; vyplněné pole server tiše zahodí (stejná odpověď jako úspěch)
  website: z.string(),
  // Token Turnstile není pole formuláře – useContactForm ho přidá až při odeslání (useTurnstile)
});

export type ContactFormValues = z.input<typeof contactSchema>;
export type ContactField = Exclude<keyof ContactFormValues, "website" | "location_id">;

/** Tělo požadavku na CONTACT_ENDPOINT: ověřený formulář + token Cloudflare Turnstile ("" = ochrana vypnutá). */
export type ContactRequest = z.output<typeof contactSchema> & { turnstile_token: string };
export type ContactResponse = { status: "ok" };
