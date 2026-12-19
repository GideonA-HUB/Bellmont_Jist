import os

from django.core.exceptions import ValidationError
from django.db import models
from PIL import Image


def validate_site_asset(uploaded):
    ext = os.path.splitext(uploaded.name)[1].lower()
    allowed = {".png", ".jpg", ".jpeg", ".webp", ".ico", ".svg"}
    if ext not in allowed:
        raise ValidationError("Upload a PNG, JPG, WEBP, ICO, or SVG file.")
    if uploaded.size > 2 * 1024 * 1024:
        raise ValidationError("File must be 2 MB or smaller.")
    if ext == ".svg":
        raw = uploaded.read().decode("utf-8", errors="ignore").lower()
        uploaded.seek(0)
        if "<script" in raw or "javascript:" in raw or "onload=" in raw:
            raise ValidationError("SVG files cannot contain scripts.")
        return
    try:
        image = Image.open(uploaded)
        image.verify()
    except Exception as exc:
        raise ValidationError("The uploaded file is not a valid image.") from exc
    finally:
        uploaded.seek(0)


class SiteAsset(models.Model):
    class Key(models.TextChoices):
        FAVICON = "favicon", "Favicon"
        LOGO_PRIMARY = "logo_primary", "Primary logo"
        LOGO_LIGHT = "logo_light", "Light logo"
        LOGO_DARK = "logo_dark", "Dark logo"

    key = models.CharField(max_length=32, choices=Key.choices, unique=True)
    image = models.FileField(upload_to="site-assets/", validators=[validate_site_asset])
    alt_text = models.CharField(max_length=140, default="Bellmont Trust Bank")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Site asset"
        verbose_name_plural = "Site Assets"

    def __str__(self) -> str:
        return self.get_key_display()
