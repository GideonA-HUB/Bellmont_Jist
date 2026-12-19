from django.contrib import admin
from django.utils.html import format_html

from apps.siteassets.models import SiteAsset


@admin.register(SiteAsset)
class SiteAssetAdmin(admin.ModelAdmin):
    list_display = ("key", "preview", "alt_text", "updated_at")
    readonly_fields = ("preview", "updated_at")
    fields = ("key", "image", "preview", "alt_text", "updated_at")

    def preview(self, obj):
        if obj and obj.image:
            return format_html(
                '<img src="{}" alt="{}" style="max-height:72px;max-width:220px;background:#073B65;padding:8px;border-radius:8px" />',
                obj.image.url,
                obj.alt_text,
            )
        return "No image uploaded"

    preview.short_description = "Preview"
