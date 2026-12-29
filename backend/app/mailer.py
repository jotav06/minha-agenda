"""Envio de e-mail de recuperação de senha. Injetado como dependência para os testes."""

import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from .config import Settings

logger = logging.getLogger("agenda.mailer")


class Mailer(Protocol):
    def send_password_reset(self, recipient: str, token: str) -> None: ...


class SMTPMailer:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send_password_reset(self, recipient: str, token: str) -> None:
        s = self.settings
        if not s.smtp_host or not s.smtp_from or not s.frontend_url.startswith("https://"):
            logger.warning("Recuperação de senha solicitada, mas o SMTP não está configurado")
            return
        msg = EmailMessage()
        msg["From"], msg["To"] = s.smtp_from, recipient
        msg["Subject"] = "Minha Agenda — recuperação de senha"
        msg.set_content(
            f"Código de recuperação (válido por {s.password_reset_ttl_seconds // 60} minutos): "
            f"{token}\nAbra a Minha Agenda em {s.frontend_url} "
            "e informe este código na área da conta."
        )
        try:
            with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15) as smtp:
                smtp.starttls()
                if s.smtp_user:
                    smtp.login(s.smtp_user, s.smtp_password.get_secret_value())
                smtp.send_message(msg)
        except (OSError, smtplib.SMTPException):
            # Nunca expor o token, o destinatário ou a existência da conta.
            logger.exception("Falha ao enviar o e-mail de recuperação")
