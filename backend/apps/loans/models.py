from django.conf import settings
from django.db import models

from apps.banking.models import BankAccount, Transaction
from apps.core.constants import CURRENCIES


class LoanApplication(models.Model):
    class LoanType(models.TextChoices):
        PERSONAL = "personal", "Personal"
        AUTO = "auto", "Auto"
        HOME = "home", "Home"
        EDUCATION = "education", "Education"
        BUSINESS = "business", "Business"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        UNDER_REVIEW = "under_review", "Under review"
        APPROVED = "approved", "Approved"
        DECLINED = "declined", "Declined"
        DISBURSED = "disbursed", "Disbursed"
        REPAID = "repaid", "Repaid"

    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="loans")
    account = models.ForeignKey(BankAccount, on_delete=models.PROTECT, related_name="loans")
    loan_type = models.CharField(max_length=20, choices=LoanType.choices)
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    currency = models.CharField(max_length=3, choices=CURRENCIES)
    purpose = models.TextField()
    term_months = models.PositiveIntegerField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    approved_rate = models.DecimalField(max_digits=6, decimal_places=3, null=True, blank=True)
    outstanding_principal = models.DecimalField(max_digits=18, decimal_places=2, default=0)
    decision_notes = models.TextField(blank=True)
    disbursement = models.ForeignKey(
        Transaction, null=True, blank=True, on_delete=models.PROTECT, related_name="loan_disbursement"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    disbursed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Loan application"

    def __str__(self) -> str:
        return f"{self.get_loan_type_display()} {self.amount} {self.currency}"


class LoanRepayment(models.Model):
    loan = models.ForeignKey(LoanApplication, on_delete=models.PROTECT, related_name="repayments")
    transaction = models.OneToOneField(Transaction, on_delete=models.PROTECT, related_name="loan_repayment")
    amount = models.DecimalField(max_digits=18, decimal_places=2)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
