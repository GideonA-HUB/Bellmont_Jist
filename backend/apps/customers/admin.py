from django.contrib import admin, messages
from django.utils.html import format_html

from apps.audit.services import record_audit
from apps.customers.models import CustomerProfile, KYCRecord
from apps.customers.views import review_kyc


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("customer_number", "user", "kyc_status", "created_at")
    list_filter = ("kyc_status",)
    search_fields = ("customer_number", "user__email", "user__first_name", "user__last_name")
    readonly_fields = ("customer_number", "created_at", "updated_at", "image_preview")
    actions = ["restrict_accounts", "restore_accounts"]

    def image_preview(self, obj):
        if obj.profile_image:
            return format_html('<img src="{}" style="max-height:80px" alt="Profile" />', obj.profile_image.url)
        return "No image"

    @admin.action(description="Restrict selected customers")
    def restrict_accounts(self, request, queryset):
        from apps.banking.models import BankAccount

        for profile in queryset:
            BankAccount.objects.filter(customer=profile.user).update(status=BankAccount.Status.RESTRICTED)
            record_audit(actor=request.user, action="account_restricted", target=profile, request=request)
        self.message_user(request, "Selected customer accounts were restricted.", messages.SUCCESS)

    @admin.action(description="Restore selected customers to active")
    def restore_accounts(self, request, queryset):
        from apps.banking.models import BankAccount

        for profile in queryset:
            BankAccount.objects.filter(customer=profile.user, status=BankAccount.Status.RESTRICTED).update(
                status=BankAccount.Status.ACTIVE
            )
            record_audit(actor=request.user, action="account_restored", target=profile, request=request)
        self.message_user(request, "Restricted accounts were restored.", messages.SUCCESS)


@admin.register(KYCRecord)
class KYCRecordAdmin(admin.ModelAdmin):
    list_display = ("profile", "document_type", "status", "created_at", "reviewed_at")
    list_filter = ("status", "document_type")
    search_fields = ("profile__customer_number", "profile__user__email")
    readonly_fields = ("document_number", "document_preview", "created_at", "reviewed_at", "reviewed_by")
    actions = ["approve_kyc", "reject_kyc"]
    date_hierarchy = "created_at"

    def document_preview(self, obj):
        if obj.document_image:
            return format_html('<img src="{}" style="max-height:180px" alt="KYC document" />', obj.document_image.url)
        return "No document"

    @admin.action(description="Approve selected KYC records")
    def approve_kyc(self, request, queryset):
        for record in queryset:
            review_kyc(record, request.user, approve=True, notes="Approved in administration.")
            record_audit(actor=request.user, action="kyc_approved", target=record, request=request)
        self.message_user(request, "Selected KYC records were approved.", messages.SUCCESS)

    @admin.action(description="Reject selected KYC records")
    def reject_kyc(self, request, queryset):
        for record in queryset:
            review_kyc(record, request.user, approve=False, notes="Rejected in administration.")
            record_audit(actor=request.user, action="kyc_rejected", target=record, request=request)
        self.message_user(request, "Selected KYC records were rejected.", messages.WARNING)
