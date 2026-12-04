"""SMTP backend – lokální vývoj s Mailpitem (`<slug>_mailpit:1025`, bez autentizace a TLS)."""

from email.message import EmailMessage as MimeMessage
from email.utils import formataddr, formatdate, make_msgid

import aiosmtplib

from app.core.email.message import EmailMessage, EmailSendError

SMTP_TIMEOUT_SECONDS = 10


class SmtpEmailSender:
    def __init__(self, host: str, port: int, from_email: str, from_name: str) -> None:
        self.host = host
        self.port = port
        self.from_email = from_email
        self.from_name = from_name

    def build_mime(self, message: EmailMessage) -> MimeMessage:
        mime = MimeMessage()
        mime["From"] = formataddr((self.from_name, self.from_email))
        mime["To"] = message.to
        mime["Subject"] = message.subject
        mime["Date"] = formatdate(localtime=False)
        mime["Message-ID"] = make_msgid(domain=self.from_email.rpartition("@")[2])
        if message.reply_to:
            mime["Reply-To"] = message.reply_to
        mime.set_content(message.text)
        return mime

    async def send(self, message: EmailMessage) -> None:
        try:
            await aiosmtplib.send(
                self.build_mime(message),
                hostname=self.host,
                port=self.port,
                timeout=SMTP_TIMEOUT_SECONDS,
            )
        except (aiosmtplib.SMTPException, OSError) as exc:
            # Výjimky aiosmtplib nesou jen odpověď serveru a adresy obálky (naše MAIL_FROM /
            # příjemce formuláře) – adresu odesílatele formuláře (Reply-To) server nevidí
            raise EmailSendError(f"SMTP: odeslání selhalo ({type(exc).__name__})") from exc
