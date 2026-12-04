"""Brevo backend – transakční e-maily přes HTTP API (produkce).

https://developers.brevo.com/reference/sendtransacemail
"""

from typing import Any

import httpx

from app.core.email.message import EmailMessage, EmailSendError

BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email"


class BrevoEmailSender:
    def __init__(
        self, client: httpx.AsyncClient, api_key: str, from_email: str, from_name: str
    ) -> None:
        self.client = client
        self.api_key = api_key
        self.from_email = from_email
        self.from_name = from_name

    def build_payload(self, message: EmailMessage) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "sender": {"name": self.from_name, "email": self.from_email},
            "to": [{"email": message.to}],
            "subject": message.subject,
            "textContent": message.text,
        }
        if message.reply_to:
            payload["replyTo"] = {"email": message.reply_to}
        return payload

    async def send(self, message: EmailMessage) -> None:
        try:
            response = await self.client.post(
                BREVO_SEND_URL,
                json=self.build_payload(message),
                headers={"api-key": self.api_key, "accept": "application/json"},
            )
        except httpx.HTTPError as exc:
            raise EmailSendError(f"Brevo: spojení selhalo ({type(exc).__name__})") from exc
        # Tělo chybové odpovědi se do výjimky nepřebírá – Brevo v něm může vracet adresy příjemců
        if response.is_error:
            raise EmailSendError(f"Brevo: odpověď HTTP {response.status_code}")
