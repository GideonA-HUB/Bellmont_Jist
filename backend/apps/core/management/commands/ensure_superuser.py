import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User


class Command(BaseCommand):
    help = "Create the first super administrator from DJANGO_SUPERUSER_EMAIL and DJANGO_SUPERUSER_PASSWORD."

    def handle(self, *args, **options):
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "").strip().lower()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD", "")
        required = os.environ.get("DJANGO_ENV") == "production"

        if not email or not password:
            if required:
                raise CommandError(
                    "Set DJANGO_SUPERUSER_EMAIL and DJANGO_SUPERUSER_PASSWORD in Railway variables."
                )
            self.stdout.write("Superuser variables are not set. Skipping.")
            return

        existing = User.objects.filter(email=email).first()
        if existing:
            if not existing.is_superuser or not existing.is_staff:
                raise CommandError(f"{email} already exists and is not a super administrator.")
            self.stdout.write(f"Super administrator {email} already exists.")
            return

        user = User(email=email, first_name="Bellmont", last_name="Administrator", is_staff=True, is_superuser=True, email_verified=True)
        try:
            validate_password(password, user)
        except ValidationError as exc:
            raise CommandError(" ".join(exc.messages)) from exc

        User.objects.create_superuser(email=email, password=password, first_name="Bellmont", last_name="Administrator")
        self.stdout.write(self.style.SUCCESS(f"Created super administrator {email}."))
