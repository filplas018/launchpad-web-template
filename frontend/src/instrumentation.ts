import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry";

// Volá se jednou při startu serveru. Bez SENTRY_DSN (i při `next build`) zůstává Sentry vypnuté.
export function register(): void {
  const options = sentryOptions(process.env.SENTRY_DSN || undefined, process.env.SITE_ENV);
  if (options) {
    Sentry.init(options);
  }
}

// Chyby ze server components, route handlerů a proxy
export const onRequestError = Sentry.captureRequestError;
