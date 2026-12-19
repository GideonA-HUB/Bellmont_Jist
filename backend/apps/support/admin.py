from django.contrib import admin

from apps.support.models import SupportMessage, SupportTicket


class SupportMessageInline(admin.TabularInline):
    model = SupportMessage
    extra = 1
    readonly_fields = ("created_at",)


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
