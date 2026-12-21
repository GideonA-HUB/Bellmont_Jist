from django.conf import settings
from django.db import models

from apps.banking.models import BankAccount, Transaction
from apps.core.constants import CURRENCIES


class Beneficiary(models.Model):
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="beneficiaries")
    name = models.CharField(max_length=140)
    bank_code = models.CharField(max_length=32)
    bank_name = models.CharField(max_length=140)
    account_number = models.CharField(max_length=64)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "Beneficiaries"
        unique_together = [("owner", "bank_code", "account_number")]

    def __str__(self) -> str:
        return f"{self.name} · {self.account_number}"


class LocalTransfer(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        REVERSED = "reversed", "Reversed"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="local_transfers")
    source_account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="local_transfers_out")
    destination_account = models.ForeignKey(
        BankAccount, null=True, blank=True, on_delete=models.PROTECT, related_name="local_transfers_in"
    )
    beneficiary_name = models.CharField(max_length=140)
    destination_bank = models.CharField(max_length=140)
    bank_code = models.CharField(max_length=32)
    account_number = models.CharField(max_length=64)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    fee = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    description = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices)
    is_internal = models.BooleanField(default=False)
    transaction = models.OneToOneField(Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="local_transfer")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Local {self.pk} {self.status}"


class InternationalTransfer(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending provider confirmation"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="international_transfers")
    source_account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="international_transfers")
    beneficiary_name = models.CharField(max_length=140)
    beneficiary_country = models.CharField(max_length=80)
    beneficiary_address = models.CharField(max_length=255)
    bank_name = models.CharField(max_length=140)
    bank_address = models.CharField(max_length=255)
    iban_or_account = models.CharField(max_length=64)
    swift_bic = models.CharField(max_length=11)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    fee = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    payout_currency = models.CharField(max_length=3, choices=CURRENCIES)
    purpose = models.CharField(max_length=180)
    exchange_rate = models.DecimalField(max_digits=18, decimal_places=8, null=True, blank=True)
    description = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    transaction = models.OneToOneField(
        Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="international_transfer"
    )
    provider_reference = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Wire {self.pk} {self.status}"
