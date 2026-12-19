import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.accounts.models import User


@pytest.mark.django_db
def test_ensure_superuser_creates_admin(monkeypatch):
    monkeypatch.setenv("DJANGO_SUPERUSER_EMAIL", "owner@bellmonttrust.example")
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", "Harbor!2026Admin")
    call_command("ensure_superuser")
    user = User.objects.get(email="owner@bellmonttrust.example")
    assert user.is_superuser
    assert user.is_staff
    assert user.email_verified
    assert user.check_password("Harbor!2026Admin")

    call_command("ensure_superuser")
    assert User.objects.filter(email="owner@bellmonttrust.example").count() == 1


@pytest.mark.django_db
def test_ensure_superuser_rejects_weak_password(monkeypatch):
    monkeypatch.setenv("DJANGO_SUPERUSER_EMAIL", "owner@bellmonttrust.example")
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", "short")
    with pytest.raises(CommandError):
        call_command("ensure_superuser")
