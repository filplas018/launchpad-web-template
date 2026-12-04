import { createHmac, randomBytes } from "node:crypto";

// Pevné okno na IP klienta v paměti procesu – Next.js standalone běží jako jediný proces, Redis
// není potřeba. Klíč je HMAC IP s náhodným klíčem procesu: IP se neuchovává čitelně ani v paměti.
// Restart kontejneru limity vynuluje.
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();
  private readonly key = randomBytes(32);

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Započítá požadavek. Vrací `null`, je-li v limitu, jinak sekundy do konce okna. */
  hit(clientIp: string): number | null {
    const now = this.now();
    // Prošlá okna pryč – mapa drží jen IP z posledního okna
    for (const [id, window] of this.windows) {
      if (window.resetAt <= now) {
        this.windows.delete(id);
      }
    }
    const id = createHmac("sha256", this.key).update(clientIp).digest("hex");
    // Okno začíná prvním požadavkem, další ho neprodlužují
    const window = this.windows.get(id) ?? { count: 0, resetAt: now + this.windowMs };
    window.count += 1;
    this.windows.set(id, window);
    return window.count <= this.limit ? null : Math.ceil((window.resetAt - now) / 1000);
  }
}

// Caddy nastaví X-Forwarded-For na IP klienta (hodnotu od klienta bez trusted_proxies nepřebírá);
// poslední položku vždy přidává Caddy. Bez hlavičky (přímý požadavek z Docker sítě) jeden společný koš.
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}
