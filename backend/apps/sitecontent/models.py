from django.db import models


class ContentBlock(models.Model):
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=180)
    subtitle = models.CharField(max_length=255, blank=True)
    body = models.TextField()
    is_published = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Page content"
        verbose_name_plural = "Homepage and page content"
        ordering = ["slug"]

    def __str__(self) -> str:
        return self.title


class FAQ(models.Model):
    question = models.CharField(max_length=255)
    answer = models.TextField()
    position = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        verbose_name = "FAQ"
        verbose_name_plural = "FAQs"
        ordering = ["position", "id"]

    def __str__(self) -> str:
        return self.question


class ContactDetail(models.Model):
    email = models.EmailField(default="support@bellmonttrust.example")
    phone = models.CharField(max_length=40, default="+1 202 555 0148")
    address = models.CharField(max_length=255, default="100 Harbour Square, Suite 800")
    hours = models.CharField(max_length=120, default="Monday to Friday, 08:00–18:00 local time")

    class Meta:
        verbose_name = "Contact information"
        verbose_name_plural = "Contact information"

    def __str__(self) -> str:
        return self.email


class ContactMessage(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=24, blank=True)
    subject = models.CharField(max_length=160)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Contact message"

    def __str__(self) -> str:
        return self.subject
