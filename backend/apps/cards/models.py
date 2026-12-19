from django.conf import settings
from django.db import models

from apps.banking.models import BankAccount


class CardApplication(models.Model):
    class CardType(models.TextChoices):
        VIRTUAL = "virtual", "Virtual"
        PHYSICAL = "physical", "Physical"

    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        IN_REVIEW = "in_review", "In review"
        APPROVED = "approved", "Approved"
        DECLINED = "declined", "Declined"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="card_applications")
    account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="card_applications")
    card_type = models.CharField(max_length=20, choices=CardType.choices)
    name_on_card = models.CharField(max_length=26)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED)
    decision_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Card application"

    def __str__(self) -> str:
        return f"{self.get_card_type_display()} application {self.pk}"


class IssuedCard(models.Model):
    class Status(models.TextChoices):
        PENDING_ISSUER = "pending_issuer", "Pending issuer"
        ACTIVE = "active", "Active"
        FROZEN = "frozen", "Frozen"
        BLOCKED = "blocked", "Blocked"

    application = models.OneToOneField(CardApplication, on_delete=models.PROTECT, related_name="issued_card")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="cards")
    account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="cards")
    card_type = models.CharField(max_length=20, choices=CardApplication.CardType.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_ISSUER)
    last4 = models.CharField(max_length=4, blank=True)
    issuer_reference = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Issued card record"

    def __str__(self) -> str:
        return f"{self.get_card_type_display()} {self.status}"
