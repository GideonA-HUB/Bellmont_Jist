from django.contrib import admin, messages

from apps.audit.services import record_audit
from apps.transfers.models import Beneficiary, InternationalTransfer, LocalTransfer
from apps.transfers.services import (
    complete_external_local,
    complete_wire,
    fail_external_local,
    fail_wire,
)


@admin.register(Beneficiary)
class BeneficiaryAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "bank_name", "account_number", "currency")
    search_fields = ("name", "account_number", "owner__email")


@admin.register(LocalTransfer)
class LocalTransferAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "beneficiary_name", "amount", "currency", "status", "is_internal", "created_at")
    list_filter = ("status", "is_internal", "currency")
    search_fields = ("beneficiary_name", "account_number", "customer__email")
    readonly_fields = [field.name for field in LocalTransfer._meta.fields]
    actions = ["complete_selected", "fail_selected"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False

    @admin.action(description="Complete selected pending external transfers")
    def complete_selected(self, request, queryset):
        for transfer in queryset:
            try:
                complete_external_local(transfer, request.user)
                record_audit(actor=request.user, action="local_transfer_completed", target=transfer, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)
        self.message_user(request, "Eligible transfers were completed.", messages.SUCCESS)

    @admin.action(description="Fail selected pending external transfers")
    def fail_selected(self, request, queryset):
        for transfer in queryset:
            try:
                fail_external_local(transfer, request.user)
                record_audit(actor=request.user, action="local_transfer_failed", target=transfer, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)


@admin.register(InternationalTransfer)
class InternationalTransferAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "beneficiary_name", "amount", "currency", "status", "created_at")
    list_filter = ("status", "currency")
    search_fields = ("beneficiary_name", "iban_or_account", "swift_bic", "customer__email")
    readonly_fields = [field.name for field in InternationalTransfer._meta.fields]
    actions = ["complete_selected", "fail_selected"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False

    @admin.action(description="Complete selected pending wires after sandbox confirmation")
    def complete_selected(self, request, queryset):
        for transfer in queryset:
            try:
                complete_wire(transfer, request.user)
                record_audit(actor=request.user, action="wire_completed", target=transfer, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)
        self.message_user(request, "Eligible wires were completed.", messages.SUCCESS)

    @admin.action(description="Fail selected pending wires and release holds")
    def fail_selected(self, request, queryset):
        for transfer in queryset:
            try:
                fail_wire(transfer, request.user)
                record_audit(actor=request.user, action="wire_failed", target=transfer, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)
