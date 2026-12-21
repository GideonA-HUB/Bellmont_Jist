from django.conf import settings
from django.db import models
from django.utils import timezone
from django.db.models import Q

from apps.core.constants import CURRENCIES


class AccountType(models.Model):
    code = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Account type"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class SystemAccount(models.Model):
    class Normal(models.TextChoices):
        DEBIT = "debit", "Debit"
        CREDIT = "credit", "Credit"

    code = models.CharField(max_length=40)
    name = models.CharField(max_length=80)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    category = models.CharField(max_length=20)
    normal = models.CharField(max_length=10, choices=Normal.choices)
    balance = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("code", "currency")]
        verbose_name = "System ledger account"

    def __str__(self) -> str:
        return f"{self.code} {self.currency}"


class BankAccount(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        RESTRICTED = "restricted", "Restricted"
        FROZEN = "frozen", "Frozen"
        CLOSED = "closed", "Closed"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="bank_accounts")
    account_type = models.ForeignKey(AccountType, on_delete=models.PROTECT, related_name="accounts")
    account_number = models.CharField(max_length=16, unique=True)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    ledger_balance = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    available_balance = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    held_balance = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    transaction_limit = models.DecimalField(max_digits=18, decimal_places=2)
    daily_limit = models.DecimalField(max_digits=18, decimal_places=2)
    opened_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Bank account"
        indexes = [models.Index(fields=["customer", "status"])]
        constraints = [
            models.CheckConstraint(condition=Q(ledger_balance__gte=0), name="ledger_balance_nonnegative"),
            models.CheckConstraint(condition=Q(available_balance__gte=0), name="available_balance_nonnegative"),
            models.CheckConstraint(condition=Q(held_balance__gte=0), name="held_balance_nonnegative"),
        ]

    def __str__(self) -> str:
        return f"{self.account_number} ({self.currency})"


class Transaction(models.Model):
    class Type(models.TextChoices):
        DEPOSIT = "deposit", "Deposit"
        WITHDRAWAL = "withdrawal", "Withdrawal"
        LOCAL_TRANSFER = "local_transfer", "Local transfer"
        INTERNATIONAL_TRANSFER = "international_transfer", "International transfer"
        CARD = "card", "Card transaction"
        FEE = "fee", "Fee"
        REFUND = "refund", "Refund"
        ADJUSTMENT = "adjustment", "Adjustment"

    class Direction(models.TextChoices):
        CREDIT = "credit", "Credit"
        DEBIT = "debit", "Debit"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        REVERSED = "reversed", "Reversed"
        CANCELLED = "cancelled", "Cancelled"

    reference = models.CharField(max_length=32, unique=True)
    account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="transactions")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="transactions")
    type = models.CharField(max_length=32, choices=Type.choices)
    direction = models.CharField(max_length=10, choices=Direction.choices)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    fee = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    description = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    idempotency_key = models.CharField(max_length=80, null=True, blank=True)
    counterparty_name = models.CharField(max_length=140, blank=True)
    counterparty_account = models.CharField(max_length=64, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    posted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["account", "created_at"]),
            models.Index(fields=["customer", "status"]),
            models.Index(fields=["type", "status"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["customer", "idempotency_key"],
                condition=Q(idempotency_key__isnull=False),
                name="uniq_customer_idempotency",
            ),
            models.CheckConstraint(condition=Q(amount__gt=0), name="transaction_amount_positive"),
            models.CheckConstraint(condition=Q(fee__gte=0), name="transaction_fee_nonnegative"),
        ]

    def __str__(self) -> str:
        return self.reference


class LedgerLine(models.Model):
    class Direction(models.TextChoices):
        DEBIT = "debit", "Debit"
        CREDIT = "credit", "Credit"

    transaction = models.ForeignKey(Transaction, on_delete=models.PROTECT, related_name="ledger_lines")
    bank_account = models.ForeignKey(
        BankAccount, null=True, blank=True, on_delete=models.PROTECT, related_name="ledger_lines"
    )
    system_account = models.ForeignKey(
        SystemAccount, null=True, blank=True, on_delete=models.PROTECT, related_name="ledger_lines"
    )
    direction = models.CharField(max_length=10, choices=Direction.choices)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    description = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "Ledger entry"
        verbose_name_plural = "Ledger entries"
        indexes = [models.Index(fields=["bank_account", "created_at"])]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="ledger_amount_positive"),
            models.CheckConstraint(
                condition=(
                    Q(bank_account__isnull=False, system_account__isnull=True)
                    | Q(bank_account__isnull=True, system_account__isnull=False)
                ),
                name="ledger_one_account",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.direction} {self.amount} {self.currency}"


class FeeSchedule(models.Model):
    code = models.CharField(max_length=40)
    name = models.CharField(max_length=80)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    flat_fee = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    percent_fee = models.DecimalField(max_digits=7, decimal_places=4, default=0)
    active = models.BooleanField(default=True)

    class Meta:
        unique_together = [("code", "currency")]
        verbose_name = "Fee schedule"

    def __str__(self) -> str:
        return f"{self.code} {self.currency}"


class IdempotencyRecord(models.Model):
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="idempotency_records")
    key = models.CharField(max_length=80)
    path = models.CharField(max_length=160)
    response_status = models.PositiveIntegerField(default=0)
    response_body = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("customer", "key")]
