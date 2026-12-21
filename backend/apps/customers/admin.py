from django.contrib import admin, messages
from django.utils import timezone
from django.utils.html import format_html

from apps.audit.services import record_audit
from apps.customers.models import CustomerProfile, KYCRecord
from apps.customers.views import file_url, review_kyc
from apps.notifications.models import Notification
from apps.notifications.services import notify


def preview_file(file_field, label):
    url = file_url(file_field)
    if not url:
        return f"No {label}"
    name = (getattr(file_field, "name", "") or url).lower()
    if name.endswith(".pdf"):
        return format_html('<a href="{}" target="_blank" rel="noopener">Open {} PDF</a>', url, label)
    return format_html(
        '<a href="{}" target="_blank" rel="noopener"><img src="{}" style="max-height:220px;max-width:100%" alt="{}" /></a>'
        '<div><a href="{}" target="_blank" rel="noopener">Open original {}</a></div>',
        url,
        url,
        label,
        url,
        label,
    )


@admin.register(CustomerProfile)
class CustomerProfileAdmin(admin.ModelAdmin):
    list_display = ("customer_number", "user", "kyc_status", "image_preview", "created_at")
    list_filter = ("kyc_status",)
    search_fields = ("customer_number", "user__email", "user__first_name", "user__last_name")
    readonly_fields = ("customer_number", "created_at", "updated_at", "image_preview")
    actions = ["restrict_accounts", "restore_accounts"]

    def image_preview(self, obj):
        return preview_file(obj.profile_image, "profile image")

    image_preview.short_description = "Profile image"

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
    list_display = ("profile", "legal_full_name", "document_type", "status", "document_preview", "created_at", "reviewed_at")
    list_filter = ("status", "document_type")
    search_fields = ("profile__customer_number", "profile__user__email", "legal_full_name", "nationality")
    readonly_fields = (
        "document_number",
        "document_preview",
        "document_back_preview",
        "proof_of_address_preview",
        "created_at",
        "reviewed_at",
        "reviewed_by",
    )
    fields = (
        "profile",
        "legal_full_name",
        "date_of_birth",
        "nationality",
        "occupation",
        "residential_address",
        "issuing_country",
        "expiry_date",
        "document_type",
        "document_number",
        "document_image",
        "document_preview",
        "document_back",
        "document_back_preview",
        "proof_of_address",
        "proof_of_address_preview",
        "status",
        "reviewer_notes",
        "reviewed_by",
        "reviewed_at",
        "created_at",
    )
    actions = ["approve_kyc", "reject_kyc"]
    date_hierarchy = "created_at"

    def save_model(self, request, obj, form, change):
        """Keep the customer's profile in step when the status is changed on this form.

        The website reads the status from the customer profile, so changing only the KYC record
        left the customer seeing "pending" after an officer marked the record verified.
        """
        status_changed = "status" in form.changed_data
        if change and status_changed and obj.status in (KYCRecord.Status.VERIFIED, KYCRecord.Status.REJECTED):
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)
        if not (status_changed or not change):
            return
        profile = obj.profile
        mapping = {
            KYCRecord.Status.VERIFIED: profile.KycStatus.VERIFIED,
            KYCRecord.Status.REJECTED: profile.KycStatus.REJECTED,
            KYCRecord.Status.PENDING: profile.KycStatus.PENDING,
        }
        new_status = mapping[obj.status]
        if profile.kyc_status != new_status:
            profile.kyc_status = new_status
            profile.save(update_fields=["kyc_status", "updated_at"])
            if obj.status in (KYCRecord.Status.VERIFIED, KYCRecord.Status.REJECTED):
                approved = obj.status == KYCRecord.Status.VERIFIED
                notify(
                    profile.user,
                    title="Identity verification approved" if approved else "Identity verification needs attention",
                    body="Your identity has been verified." if approved else "Your identity documents were not approved.",
                    category=Notification.Category.ACCOUNT,
                )
            record_audit(
                actor=request.user,
                action="kyc_approved" if obj.status == KYCRecord.Status.VERIFIED else "kyc_status_changed",
                target=obj,
                request=request,
            )

    def document_preview(self, obj):
        return preview_file(obj.document_image, "KYC document")

    def document_back_preview(self, obj):
        return preview_file(obj.document_back, "document back")

    def proof_of_address_preview(self, obj):
        return preview_file(obj.proof_of_address, "proof of address")

    document_preview.short_description = "Document preview"
    document_back_preview.short_description = "Document back preview"
    proof_of_address_preview.short_description = "Proof of address preview"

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
