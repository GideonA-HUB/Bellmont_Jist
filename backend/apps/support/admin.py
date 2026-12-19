from django.contrib import admin
from django.utils.html import format_html

from apps.customers.views import file_url
from apps.support.models import SupportMessage, SupportTicket


class SupportMessageInline(admin.TabularInline):
    model = SupportMessage
    extra = 1
    readonly_fields = ("created_at", "attachment_preview")

    def attachment_preview(self, obj):
        url = file_url(obj.attachment)
        if not url:
            return "No attachment"
        name = (obj.attachment.name or url).lower()
        if name.endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
            return format_html('<a href="{}" target="_blank" rel="noopener"><img src="{}" style="max-height:120px" alt="Attachment" /></a>', url, url)
        return format_html('<a href="{}" target="_blank" rel="noopener">Open attachment</a>', url)


@admin.register(SupportTicket)
class SupportTicketAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer", "category", "subject", "status", "updated_at")
    list_filter = ("status", "category")
    search_fields = ("reference", "subject", "customer__email")
    inlines = [SupportMessageInline]
    date_hierarchy = "created_at"

    def save_formset(self, request, form, formset, change):
        instances = formset.save(commit=False)
        for instance in instances:
            if not instance.pk:
                instance.author = request.user
                instance.is_staff_reply = True
            instance.save()
        formset.save_m2m()
        ticket = form.instance
        if instances:
            ticket.status = SupportTicket.Status.AWAITING_CUSTOMER
            ticket.save(update_fields=["status", "updated_at"])


@admin.register(SupportMessage)
class SupportMessageAdmin(admin.ModelAdmin):
    list_display = ("ticket", "author", "is_staff_reply", "attachment_preview", "created_at")
    search_fields = ("ticket__reference", "author__email", "body")
    readonly_fields = ("attachment_preview", "created_at")

    def attachment_preview(self, obj):
        url = file_url(obj.attachment)
        if not url:
            return "No attachment"
        return format_html('<a href="{}" target="_blank" rel="noopener">Open attachment</a>', url)
