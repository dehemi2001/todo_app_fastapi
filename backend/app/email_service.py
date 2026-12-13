import html
import logging
from email.message import EmailMessage

import aiosmtplib

from app.config import settings

logger = logging.getLogger(__name__)

PLACEHOLDER_VALUES = {
    "",
    "your_email@gmail.com",
    "xxxx_xxxx_xxxx_xxxx",
}


def _is_smtp_configured() -> bool:
    user = settings.smtp_user.strip()
    password = settings.smtp_password.strip()
    return (
        user not in PLACEHOLDER_VALUES
        and password not in PLACEHOLDER_VALUES
    )


def _build_from_header() -> str:
    email_from = settings.email_from.strip()
    smtp_user = settings.smtp_user.strip()

    if email_from and "@" in email_from:
        return email_from
    if email_from and smtp_user:
        return f"{email_from} <{smtp_user}>"
    return f"Todo App <{smtp_user}>"


async def _send_email(
    to_email: str,
    subject: str,
    plain_body: str,
    html_body: str,
    fallback_url: str,
) -> None:
    if not _is_smtp_configured():
        logger.warning(
            "SMTP not configured — printing email link instead.\n"
            "  To     : %s\n"
            "  Subject: %s\n"
            "  Link   : %s",
            to_email,
            subject,
            fallback_url,
        )
        return

    msg = EmailMessage()
    msg["From"] = _build_from_header()
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    clean_password = settings.smtp_password.replace(" ", "").strip()

    try:
        await aiosmtplib.send(
            msg,
            hostname=settings.smtp_host,
            port=settings.smtp_port,
            username=settings.smtp_user.strip(),
            password=clean_password,
            start_tls=True,
            timeout=15,
        )
        logger.info("Email sent to %s (%s)", to_email, subject)
    except Exception:
        logger.exception("Failed to send email to %s (%s)", to_email, subject)


async def send_verification_email(
    to_email: str, full_name: str, token: str
) -> None:
    verify_url = f"{settings.frontend_url.rstrip('/')}/verify-email?token={token}"
    safe_name = html.escape(full_name)

    plain_body = (
        f"Hi {full_name},\n\n"
        "Welcome to Todo App! Please verify your email address by opening the link below:\n"
        f"{verify_url}\n\n"
        "This link will expire in 24 hours.\n"
        "If you did not create an account, you can safely ignore this email.\n"
    )

    html_body = f"""\
<!DOCTYPE html>
<html>
  <body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h2 style="margin-top: 0; color: #111827;">Verify your email address</h2>
      <p>Hi {safe_name},</p>
      <p>Thanks for registering for <strong>Todo App</strong>. Click the button below to confirm your email address and activate your account:</p>
      <p style="margin: 24px 0;">
        <a href="{verify_url}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
          Verify Email
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">
        Or copy and paste this link into your browser:<br />
        <a href="{verify_url}" style="color: #2563eb;">{verify_url}</a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">This link expires in 24 hours.</p>
    </div>
  </body>
</html>
"""

    await _send_email(
        to_email=to_email,
        subject="Verify your Todo App account",
        plain_body=plain_body,
        html_body=html_body,
        fallback_url=verify_url,
    )


async def send_password_reset_email(
    to_email: str, full_name: str, token: str
) -> None:
    reset_url = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token}"
    safe_name = html.escape(full_name)

    plain_body = (
        f"Hi {full_name},\n\n"
        "We received a request to reset your Todo App password. Open the link below to set a new password:\n"
        f"{reset_url}\n\n"
        "This link will expire in 30 minutes.\n"
        "If you did not request a password reset, you can safely ignore this email.\n"
    )

    html_body = f"""\
<!DOCTYPE html>
<html>
  <body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h2 style="margin-top: 0; color: #111827;">Reset your password</h2>
      <p>Hi {safe_name},</p>
      <p>We received a request to reset your <strong>Todo App</strong> password. Click the button below to choose a new password:</p>
      <p style="margin: 24px 0;">
        <a href="{reset_url}" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">
        Or copy and paste this link into your browser:<br />
        <a href="{reset_url}" style="color: #2563eb;">{reset_url}</a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">This link expires in 30 minutes. If you didn't request this, ignore this email.</p>
    </div>
  </body>
</html>
"""

    await _send_email(
        to_email=to_email,
        subject="Reset your Todo App password",
        plain_body=plain_body,
        html_body=html_body,
        fallback_url=reset_url,
    )


async def send_email_change_verification_email(
    to_email: str, full_name: str, token: str
) -> None:
    confirm_url = (
        f"{settings.frontend_url.rstrip('/')}/verify-email-change?token={token}"
    )
    safe_name = html.escape(full_name)

    plain_body = (
        f"Hi {full_name},\n\n"
        "You requested to change the email address on your Todo App account to this address.\n"
        "Confirm your new email address by opening the link below:\n"
        f"{confirm_url}\n\n"
        "This link will expire in 1 hour.\n"
        "If you did not request this change, you can safely ignore this email and your account email will remain unchanged.\n"
    )

    html_body = f"""\
<!DOCTYPE html>
<html>
  <body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;">
    <div style="max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <h2 style="margin-top: 0; color: #111827;">Confirm your new email address</h2>
      <p>Hi {safe_name},</p>
      <p>You requested to update your <strong>Todo App</strong> account email to this address. Click the button below to confirm:</p>
      <p style="margin: 24px 0;">
        <a href="{confirm_url}" style="background-color: #4f46e5; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
          Confirm New Email
        </a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">
        Or copy and paste this link into your browser:<br />
        <a href="{confirm_url}" style="color: #4f46e5;">{confirm_url}</a>
      </p>
      <p style="font-size: 13px; color: #6b7280;">This link expires in 1 hour. If you didn't request this change, ignore this email.</p>
    </div>
  </body>
</html>
"""

    await _send_email(
        to_email=to_email,
        subject="Confirm your new Todo App email address",
        plain_body=plain_body,
        html_body=html_body,
        fallback_url=confirm_url,
    )