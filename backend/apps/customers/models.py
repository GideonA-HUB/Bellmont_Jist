from django.conf import settings
from django.db import models


class CustomerProfile(models.Model):
    class KycStatus(models.TextChoices):
        UNVERIFIED = "unverified", "Unverified"
        PENDING = "pending", "Pending review"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    customer_number = models.CharField(max_length=20, unique=True)
    kyc_status = models.CharField(max_length=20, choices=KycStatus.choices, default=KycStatus.UNVERIFIED)
    profile_image = models.FileField(upload_to="profiles/", blank=True)
    notify_transactions = models.BooleanField(default=True)
    notify_security = models.BooleanField(default=True)
    notify_announcements = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Customer profile"
        verbose_name_plural = "Customer profiles"

    def __str__(self) -> str:
        return self.customer_number


class KYCRecord(models.Model):
    class DocumentType(models.TextChoices):
        PASSPORT = "passport", "Passport"
        NATIONAL_ID = "national_id", "National ID"
        DRIVERS_LICENSE = "drivers_license", "Driver's licence"
        RESIDENCE_PERMIT = "residence_permit", "Residence permit"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"

    profile = models.ForeignKey(CustomerProfile, on_delete=models.CASCADE, related_name="kyc_records")
    legal_full_name = models.CharField(max_length=180, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    nationality = models.CharField(max_length=80, blank=True)
    occupation = models.CharField(max_length=120, blank=True)
    residential_address = models.CharField(max_length=255, blank=True)
    issuing_country = models.CharField(max_length=80, blank=True)
    expiry_date = models.DateField(null=True, blank=True)
    document_type = models.CharField(max_length=32, choices=DocumentType.choices)
    document_number = models.CharField(max_length=255)
    document_image = models.FileField(upload_to="kyc/")
    document_back = models.FileField(upload_to="kyc/", blank=True)
    proof_of_address = models.FileField(upload_to="kyc/", blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    reviewer_notes = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="kyc_reviews",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "KYC record"
        verbose_name_plural = "KYC records"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.profile.customer_number} {self.document_type}"
