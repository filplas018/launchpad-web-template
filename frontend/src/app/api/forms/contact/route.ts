import * as Sentry from "@sentry/nextjs";

import { getFormsConfig } from "@/features/contact-form/server/config";
import { createEmailSender } from "@/features/contact-form/server/email";
import {
  CONTACT_RATE_LIMIT,
  CONTACT_RATE_WINDOW_MS,
  handleContact,
} from "@/features/contact-form/server/handler";
import { RateLimiter } from "@/features/contact-form/server/rate-limit";
import { getEnv } from "@/lib/env";

// Kontaktní formulář projektu bez backendu: Caddy posílá /api/* na frontend a prohlížeč sem
// formulář POSTuje (features/contact-form/api.ts). Logika v features/contact-form/server/handler.ts.
// Rate limit drží proces Next.js v paměti – jeden limiter na proces.
const rateLimiter = new RateLimiter(CONTACT_RATE_LIMIT, CONTACT_RATE_WINDOW_MS);

export async function POST(request: Request): Promise<Response> {
  const config = getFormsConfig();
  const env = getEnv();
  return handleContact(request, {
    config,
    rateLimiter,
    directus: { url: env.DIRECTUS_INTERNAL_URL, token: env.DIRECTUS_READ_TOKEN },
    sendEmail: createEmailSender(config),
    reportError: (error) => Sentry.captureException(error),
  });
}
