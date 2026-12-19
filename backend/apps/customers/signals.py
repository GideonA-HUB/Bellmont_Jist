import secrets

from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.accounts.models import User
from apps.customers.models import CustomerProfile


def generate_customer_number() -> str:
    for _ in range(12):
        number = f"BTB-{secrets.randbelow(900000) + 100000}"
        if not CustomerProfile.objects.filter(customer_number=number).exists():
            return number
    raise RuntimeError("Could not generate a customer number.")


@receiver(post_save, sender=User)
def ensure_profile(sender, instance, created, **kwargs):
    if created:
        CustomerProfile.objects.get_or_create(
            user=instance,
            defaults={"customer_number": generate_customer_number()},
        )
