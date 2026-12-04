import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FormsConfig } from "./config";
import { EmailSendError } from "./email";
import { buildNotification, type ContactDeps, handleContact, NOTIFICATION_SUBJECT } from "./handler";
import { RateLimiter } from "./rate-limit";
import { resolveRecipient } from "./recipients";
import { TurnstileUnavailable, verifyTurnstile } from "./turnstile";

vi.mock("./turnstile", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  verifyTurnstile: vi.fn(),
}));
vi.mock("./recipients", () => ({ resolveRecipient: vi.fn() }));

const CONFIG: FormsConfig = {
  MAIL_FROM: "web@example.cz",
  MAIL_FROM_NAME: "Acme",
  CONTACT_EMAIL_TO: "info@example.cz",
  TURNSTILE_SECRET_KEY: "turnstile-secret",
  EMAIL_BACKEND: "mailpit",
  MAILPIT_URL: "http://acme_mailpit:8025",
};

const FORM = {
  location_id: 7,
  name: "Jana",
  email: "jana@example.cz",
  phone: "+420 777 123 456",
  message: "Dobrý den",
  website: "",
  turnstile_token: "token",
};

function deps(overrides: Partial<ContactDeps> = {}): ContactDeps {
  return {
    config: CONFIG,
    rateLimiter: new RateLimiter(5, 60_000),
    directus: { url: "http://acme_directus:8055", token: "t".repeat(32) },
    sendEmail: vi.fn(async () => {}),
    reportError: vi.fn(),
    ...overrides,
  };
}

function post(body: unknown, ip: string | null = "203.0.113.7"): Request {
  return new Request("https://example.cz/api/forms/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(ip && { "X-Forwarded-For": ip }) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.mocked(verifyTurnstile).mockResolvedValue(true);
  vi.mocked(resolveRecipient).mockResolvedValue("praha@example.cz");
});

describe("handleContact", () => {
  it("ověří token s IP klienta a pošle e-mail provozovně z bloku", async () => {
    const d = deps();

    const response = await handleContact(post(FORM), d);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(verifyTurnstile).toHaveBeenCalledExactlyOnceWith("turnstile-secret", "token", "203.0.113.7");
    expect(resolveRecipient).toHaveBeenCalledExactlyOnceWith(d.directus, 7, "info@example.cz");
    expect(d.sendEmail).toHaveBeenCalledExactlyOnceWith(buildNotification({ ...FORM }, "praha@example.cz"));
  });

  it("nepovinná pole smí chybět – formulář bez provozovny jde na zálohu", async () => {
    const d = deps({ config: { ...CONFIG, TURNSTILE_SECRET_KEY: "" } });

    const response = await handleContact(post({ name: "Jana", email: "jana@example.cz", message: "Ahoj" }), d);

    expect(response.status).toBe(200);
    expect(verifyTurnstile).not.toHaveBeenCalled();
    expect(resolveRecipient).toHaveBeenCalledWith(d.directus, null, "info@example.cz");
  });

  it("bez IP v hlavičce neposílá Cloudflare IP", async () => {
    await handleContact(post(FORM, null), deps());

    expect(verifyTurnstile).toHaveBeenCalledWith("turnstile-secret", "token", null);
  });

  it.each([
    ["neplatný JSON", "{"],
    ["prázdné jméno", { ...FORM, name: "   " }],
    ["neplatný e-mail", { ...FORM, email: "jana" }],
    ["dlouhý token", { ...FORM, turnstile_token: "x".repeat(2049) }],
  ])("%s → 422 a nic se neodešle", async (_, body) => {
    const d = deps();

    const response = await handleContact(post(body), d);

    expect(response.status).toBe(422);
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("vyplněný honeypot: stejná úspěšná odpověď, bez Turnstile a e-mailu", async () => {
    const d = deps();

    const response = await handleContact(post({ ...FORM, website: "https://spam.example" }), d);

    expect(await response.json()).toEqual({ status: "ok" });
    expect(verifyTurnstile).not.toHaveBeenCalled();
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("odmítnutý token → 403 a nic se neodešle", async () => {
    vi.mocked(verifyTurnstile).mockResolvedValue(false);
    const d = deps();

    const response = await handleContact(post(FORM), d);

    expect(response.status).toBe(403);
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("nedostupný Turnstile → 503 a Sentry (ochrana se neobchází)", async () => {
    const error = new TurnstileUnavailable("HTTP 500");
    vi.mocked(verifyTurnstile).mockRejectedValue(error);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps();

    const response = await handleContact(post(FORM), d);

    expect(response.status).toBe(503);
    expect(d.reportError).toHaveBeenCalledExactlyOnceWith(error);
    expect(d.sendEmail).not.toHaveBeenCalled();
  });

  it("selhání e-mailu → 502 (zpráva se neukládá, odesílatel to musí vědět) a Sentry", async () => {
    const error = new EmailSendError("Brevo: odpověď HTTP 500");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps({ sendEmail: vi.fn(async () => Promise.reject(error)) });

    const response = await handleContact(post(FORM), d);

    expect(response.status).toBe(502);
    expect(d.reportError).toHaveBeenCalledExactlyOnceWith(error);
    // V logu jen ID provozovny – žádné údaje z formuláře
    expect(JSON.stringify(log.mock.calls)).not.toContain("jana@example.cz");
  });

  it("nad limit z jedné IP → 429 s Retry-After, jiná IP projde", async () => {
    const d = deps({ rateLimiter: new RateLimiter(1, 60_000) });
    await handleContact(post(FORM), d);

    const limited = await handleContact(post(FORM), d);
    const other = await handleContact(post(FORM, "198.51.100.1"), d);

    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("60");
    expect(other.status).toBe(200);
  });
});

describe("buildNotification", () => {
  it("telefon jen když je vyplněný; odpověď jde odesílateli", () => {
    const form = { ...FORM, location_id: null, phone: "" };

    expect(buildNotification(form, "info@example.cz")).toEqual({
      to: "info@example.cz",
      subject: NOTIFICATION_SUBJECT,
      text: "Jméno: Jana\nE-mail: jana@example.cz\n\nDobrý den\n",
      replyTo: "jana@example.cz",
    });
    expect(buildNotification(FORM, "x@example.cz").text).toContain("Telefon: +420 777 123 456\n");
  });
});
