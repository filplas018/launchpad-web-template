import type { BrowserOptions, NodeOptions } from "@sentry/nextjs";

// Hlavičky nesoucí IP klienta (Caddy nastavuje X-Forwarded-For)
const CLIENT_IP_HEADERS = ["x-forwarded-for", "x-real-ip", "forwarded", "cf-connecting-ip"];

// Společné nastavení serveru i prohlížeče. Bez DSN se Sentry vůbec neinicializuje.
// Ekvivalent `sendDefaultPii: false` (Sentry SDK v11 ho nahradilo volbou `dataCollection`):
// žádná IP ani údaje o uživateli, cookies, těla požadavků (kontaktní formulář) ani lokální proměnné.
// Session Replay se nepřidává – vyžadoval by souhlas uživatele.
export function sentryOptions(
  dsn: string | undefined,
  environment: string | undefined,
): (BrowserOptions & NodeOptions) | null {
  if (!dsn) {
    return null;
  }
  return {
    dsn,
    environment,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpBodies: [],
      httpHeaders: { request: { deny: CLIENT_IP_HEADERS }, response: true },
      stackFrameVariables: false,
    },
  };
}
