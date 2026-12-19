from datetime import timedelta

from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken


def issue_tokens(user, remember_me: bool = False) -> tuple[str, str]:
    refresh = RefreshToken.for_user(user)
    lifetime = timedelta(days=settings.REMEMBER_ME_DAYS) if remember_me else timedelta(days=1)
    refresh.set_exp(lifetime=lifetime)
    return str(refresh.access_token), str(refresh)


def set_refresh_cookie(response, refresh: str, remember_me: bool) -> None:
    max_age = (settings.REMEMBER_ME_DAYS if remember_me else 1) * 24 * 60 * 60
    response.set_cookie(
        settings.AUTH_COOKIE_NAME,
        refresh,
        max_age=max_age,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        path="/api/v1/auth",
    )


def clear_refresh_cookie(response) -> None:
    response.delete_cookie(settings.AUTH_COOKIE_NAME, path="/api/v1/auth")
