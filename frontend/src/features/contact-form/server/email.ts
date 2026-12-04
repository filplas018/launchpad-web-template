import type { FormsConfig } from "./config";

// Odeslání e-mailu z frontendu (projekt bez backendu): produkce Brevo API, lokálně a v E2E HTTP API
// Mailpitu. Oba přes fetch – frontend nepotřebuje SMTP knihovnu.

export type EmailMessage = { to: string; subject: string; text: string; replyTo?: string };
export type EmailSender = (message: EmailMessage) => Promise<void>;

/** Zpráva výjimky nesmí obsahovat adresy ani obsah e-mailu – končí v logu a v Sentry. */
export class EmailSendError extends Error {
  override name = "EmailSendError";
}

// https://developers.brevo.com/reference/sendtransacemail
export const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10_000;

export function createEmailSender(config: FormsConfig): EmailSender {
  if (config.EMAIL_BACKEND === "brevo") {
    return (message) =>
      post("Brevo", BREVO_SEND_URL, { "api-key": config.BREVO_API_KEY }, {
        sender: { name: config.MAIL_FROM_NAME, email: config.MAIL_FROM },
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        ...(message.replyTo && { replyTo: { email: message.replyTo } }),
      });
  }
  // https://mailpit.axllent.org/docs/api-v1/ – POST /api/v1/send
  return (message) =>
    post("Mailpit", `${config.MAILPIT_URL}/api/v1/send`, {}, {
      From: { Name: config.MAIL_FROM_NAME, Email: config.MAIL_FROM },
      To: [{ Email: message.to }],
      Subject: message.subject,
      Text: message.text,
      ...(message.replyTo && { ReplyTo: [{ Email: message.replyTo }] }),
    });
}

async function post(service: string, url: string, headers: Record<string, string>, payload: object): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new EmailSendError(`${service}: spojení selhalo`, { cause: error });
  }
  // Tělo chybové odpovědi se do výjimky nepřebírá – služba v něm může vracet adresy příjemců
  if (!response.ok) {
    throw new EmailSendError(`${service}: odpověď HTTP ${response.status}`);
  }
}
