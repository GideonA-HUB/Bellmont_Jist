from django.contrib import admin, messages

from apps.audit.services import record_audit
from apps.cards.models import CardApplication, IssuedCard


@admin.register(CardApplication)
class CardApplicationAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "card_type", "name_on_card", "status", "created_at")
    list_filter = ("status", "card_type")
    search_fields = ("customer__email", "name_on_card")
    actions = ["approve_sandbox_record", "decline_selected"]

    @admin.action(description="Approve and create a pending-issuer card record")
    def approve_sandbox_record(self, request, queryset):
        for application in queryset.exclude(status=CardApplication.Status.APPROVED):
            application.status = CardApplication.Status.APPROVED
            application.decision_notes = (
                "Approved as a sandbox record. No card issuer is configured, so no PAN, CVV, or PIN was created."
            )
            application.save(update_fields=["status", "decision_notes", "updated_at"])
            IssuedCard.objects.get_or_create(
                application=application,
                defaults={
                    "customer": application.customer,
                    "account": application.account,
                    "card_type": application.card_type,
                    "status": IssuedCard.Status.PENDING_ISSUER,
                },
            )
            record_audit(actor=request.user, action="card_approved", target=application, request=request)
        self.message_user(request, "Applications were approved without inventing card numbers.", messages.SUCCESS)

    @admin.action(description="Decline selected card applications")
    def decline_selected(self, request, queryset):
        queryset.update(status=CardApplication.Status.DECLINED, decision_notes="Declined in administration.")


@admin.register(IssuedCard)
class IssuedCardAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "card_type", "status", "last4", "issuer_reference", "created_at")
    list_filter = ("status", "card_type")
    search_fields = ("customer__email", "issuer_reference", "last4")
    fields = (
        "application",
        "customer",
        "account",
        "card_type",
        "status",
        "last4",
        "issuer_reference",
        "created_at",
        "updated_at",
    )

    def get_readonly_fields(self, request, obj=None):
        # Linked records are fixed once created; timestamps are always read-only.
        if obj is None:
            return ("created_at", "updated_at")
        return ("application", "customer", "account", "card_type", "created_at", "updated_at")

    help_text = "Enter last4 and an issuer reference only when a real issuer has activated the card. Never store CVV or PIN."
