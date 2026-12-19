from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Category(models.TextChoices):
        TRANSACTION = "transaction", "Transaction"
        DEPOSIT = "deposit", "Deposit"
        TRANSFER = "transfer", "Transfer"
        SECURITY = "security", "Security"
        ACCOUNT = "account", "Account"
        ANNOUNCEMENT = "announcement", "Announcement"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    title = models.CharField(max_length=160)
    body = models.TextField()
    category = models.CharField(max_length=32, choices=Category.choices)
    is_read = models.BooleanField(default=False)
    link = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "is_read", "created_at"])]

    def __str__(self) -> str:
        return self.title
