from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from apps.accounts.tokens import EmailToken
from apps.core.crypto import hash_token, new_token


def issue_email_token(user, purpose: str, hours: int) -> str:
    raw = new_token()
    EmailToken.objects.filter(user=user, purpose=purpose, used_at__isnull=True).update(used_at=timezone.now())
    EmailToken.objects.create(
        user=user,
        purpose=purpose,
        token_hash=hash_token(raw),
        expires_at=timezone.now() + timedelta(hours=hours),
    )
    return raw


def consume_email_token(raw: str, purpose: str) -> EmailToken | None:
    record = EmailToken.objects.filter(
        token_hash=hash_token(raw),
        purpose=purpose,
        used_at__isnull=True,
        expires_at__gt=timezone.now(),
    ).select_related("user").first()
    return record


def send_verification_email(user) -> None:
    raw = issue_email_token(user, EmailToken.Purpose.VERIFY, 24)
    link = f"{settings.FRONTEND_URL}/verify-email?token={raw}"
    send_mail(
        "Verify your Bellmont Trust Bank email",
        f"Hello {user.first_name},\n\nConfirm your email to finish opening your Bellmont Trust Bank account:\n{link}\n\nThis link expires in 24 hours.",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )


def send_reset_email(user) -> None:
    raw = issue_email_token(user, EmailToken.Purpose.RESET, 1)
    link = f"{settings.FRONTEND_URL}/reset-password?token={raw}"
    send_mail(
        "Reset your Bellmont Trust Bank password",
        f"Hello {user.first_name},\n\nUse this link to choose a new password. It expires in one hour.\n{link}\n\nIf you did not request this, you can ignore the email.",
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )
