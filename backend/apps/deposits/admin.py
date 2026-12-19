from django.contrib import admin, messages

from apps.audit.services import record_audit
from apps.deposits.models import Deposit
from apps.deposits.services import reject_deposit, verify_deposit


@admin.register(Deposit)
class DepositAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer", "amount", "currency", "method", "status", "created_at", "verified_at")
    list_filter = ("status", "method", "currency")
    search_fields = ("reference", "customer__email", "provider_reference")
    readonly_fields = [field.name for field in Deposit._meta.fields]
    actions = ["verify_selected", "reject_selected"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False

    @admin.action(description="Verify selected deposits and credit the sandbox ledger")
    def verify_selected(self, request, queryset):
        if not request.user.has_perm("deposits.verify_deposit") and not request.user.is_superuser:
            self.message_user(request, "You do not have permission to verify deposits.", messages.ERROR)
            return
        for deposit in queryset:
            try:
                verify_deposit(deposit, request.user)
                record_audit(actor=request.user, action="deposit_verified", target=deposit, request=request)
            except Exception as exc:
                self.message_user(request, f"{deposit.reference}: {exc}", messages.ERROR)
        self.message_user(request, "Eligible deposits were verified.", messages.SUCCESS)

    @admin.action(description="Reject selected pending deposits")
    def reject_selected(self, request, queryset):
        for deposit in queryset:
            try:
                reject_deposit(deposit, request.user)
                record_audit(actor=request.user, action="deposit_rejected", target=deposit, request=request)
            except Exception as exc:
                self.message_user(request, f"{deposit.reference}: {exc}", messages.ERROR)
