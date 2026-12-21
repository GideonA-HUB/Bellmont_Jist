from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.banking.models import BankAccount, Transaction
from apps.core.constants import CURRENCIES


class Deposit(models.Model):
    class Method(models.TextChoices):
        BANK_TRANSFER = "bank_transfer", "Bank transfer"
        PAYMENT_GATEWAY = "payment_gateway", "Payment gateway"
        OTHER = "other", "Other approved method"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending verification"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"
        CANCELLED = "cancelled", "Cancelled"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="deposits")
    account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="deposits")
    method = models.CharField(max_length=32, choices=Method.choices)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    reference = models.CharField(max_length=32, unique=True)
    provider_reference = models.CharField(max_length=80, blank=True)
    description = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    instructions = models.TextField()
    transaction = models.OneToOneField(Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="deposit")
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="verified_deposits"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]
        permissions = [("verify_deposit", "Can verify deposits"), ("reject_deposit", "Can reject deposits")]

    def __str__(self) -> str:
        return self.reference
