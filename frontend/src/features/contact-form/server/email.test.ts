import { describe, expect, it, vi } from "vitest";

import type { FormsConfig } from "./config";
import { BREVO_SEND_URL, createEmailSender, EmailSendError } from "./email";

const COMMON = {
  MAIL_FROM: "web@example.cz",
  MAIL_FROM_NAME: "Acme",
  CONTACT_EMAIL_TO: "info@example.cz",
  TURNSTILE_SECRET_KEY: "",
};
const BREVO: FormsConfig = { ...COMMON, EMAIL_BACKEND: "brevo", BREVO_API_KEY: "brevo-key" };
const MAILPIT: FormsConfig = { ...COMMON, EMAIL_BACKEND: "mailpit", MAILPIT_URL: "http://acme_mailpit:8025" };
const MESSAGE = { to: "praha@example.cz", subject: "Předmět", text: "Text", replyTo: "jana@example.cz" };

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(async () => {
    if (response instanceof Error) {
      throw response;
    }
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sent(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  return { url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) as unknown };
}

describe("createEmailSender", () => {
  it("Brevo: transakční API s klíčem a Reply-To odesílatele formuláře", async () => {
    const fetchMock = stubFetch(Response.json({ messageId: "1" }, { status: 201 }));

    await createEmailSender(BREVO)(MESSAGE);

    const { url, headers, body } = sent(fetchMock);
    expect(url).toBe(BREVO_SEND_URL);
    expect(headers).toMatchObject({ "api-key": "brevo-key", "Content-Type": "application/json" });
    expect(body).toEqual({
      sender: { name: "Acme", email: "web@example.cz" },
      to: [{ email: "praha@example.cz" }],
      subject: "Předmět",
      textContent: "Text",
      replyTo: { email: "jana@example.cz" },
    });
  });

  it("Mailpit: HTTP API /api/v1/send, bez Reply-To ho nepřidá", async () => {
    const fetchMock = stubFetch(Response.json({ ID: "abc" }));

    await createEmailSender(MAILPIT)({ ...MESSAGE, replyTo: undefined });

    const { url, headers, body } = sent(fetchMock);
    expect(url).toBe("http://acme_mailpit:8025/api/v1/send");
    expect(headers).not.toHaveProperty("api-key");
    expect(body).toEqual({
      From: { Name: "Acme", Email: "web@example.cz" },
      To: [{ Email: "praha@example.cz" }],
      Subject: "Předmět",
      Text: "Text",
    });
  });

  it("Mailpit: Reply-To jako seznam adres", async () => {
    const fetchMock = stubFetch(Response.json({ ID: "abc" }));

    await createEmailSender(MAILPIT)(MESSAGE);

    expect(sent(fetchMock).body).toMatchObject({ ReplyTo: [{ Email: "jana@example.cz" }] });
  });

  it("chybová odpověď → EmailSendError bez těla odpovědi (může obsahovat adresy)", async () => {
    stubFetch(Response.json({ message: "invalid praha@example.cz" }, { status: 400 }));

    const error = await createEmailSender(BREVO)(MESSAGE).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EmailSendError);
    expect((error as Error).message).toBe("Brevo: odpověď HTTP 400");
  });

  it("výpadek spojení → EmailSendError", async () => {
    stubFetch(new TypeError("fetch failed"));

    await expect(createEmailSender(MAILPIT)(MESSAGE)).rejects.toThrow("Mailpit: spojení selhalo");
  });
});
