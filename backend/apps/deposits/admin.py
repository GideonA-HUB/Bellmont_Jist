from django import forms
from django.contrib import admin, messages

from apps.audit.services import record_audit
from apps.core.crypto import new_reference
from apps.deposits.models import Deposit
from apps.deposits.services import SANDBOX_INSTRUCTIONS, reject_deposit, verify_deposit


class DepositAddForm(forms.ModelForm):
    credit_now = forms.BooleanField(
        required=False,
        initial=True,
        label="Verify and credit the account now",
        help_text=(
            "Posts the deposit to the ledger immediately, dated now, so it appears in the customer's "
            "balance, transactions and dashboard. Untick to leave it pending for later verification."
        ),
    )

    class Meta:
        model = Deposit
        fields = ("customer", "account", "method", "amount", "currency", "provider_reference", "instructions")

    def clean(self):
        data = super().clean()
        customer, account, amount, currency = (data.get(k) for k in ("customer", "account", "amount", "currency"))
        if account is not None and customer is not None and account.customer_id != customer.pk:
            raise forms.ValidationError("The selected account does not belong to the selected customer.")
        if account is not None and currency and account.currency != currency:
            raise forms.ValidationError(f"The deposit currency must match the account currency ({account.currency}).")
        if amount is not None and amount <= 0:
            raise forms.ValidationError("Enter an amount greater than zero.")
        return data


@admin.register(Deposit)
class DepositAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer", "amount", "currency", "method", "status", "created_at", "verified_at")
    list_filter = ("status", "method", "currency")
    search_fields = ("reference", "customer__email", "provider_reference")
    readonly_fields = [field.name for field in Deposit._meta.fields]
    actions = ["verify_selected", "reject_selected"]
    date_hierarchy = "created_at"

    def get_form(self, request, obj=None, **kwargs):
        if obj is None:
            kwargs["form"] = DepositAddForm
        return super().get_form(request, obj, **kwargs)

    def get_fields(self, request, obj=None):
        if obj is None:
            return (*DepositAddForm.Meta.fields, "credit_now")
        return [field.name for field in Deposit._meta.fields]

    def get_readonly_fields(self, request, obj=None):
        return () if obj is None else [field.name for field in Deposit._meta.fields]

    def get_changeform_initial_data(self, request):
        initial = super().get_changeform_initial_data(request)
        initial.setdefault("method", Deposit.Method.BANK_TRANSFER)
        initial.setdefault("instructions", SANDBOX_INSTRUCTIONS)
        return initial

    def save_model(self, request, obj, form, change):
        if not change:
            # A staff-created deposit is recorded as pending. The ledger is credited only when an
            # authorised officer verifies it with the "Verify selected deposits" action.
            obj.reference = new_reference("DEP")
            obj.status = Deposit.Status.PENDING
        super().save_model(request, obj, form, change)
        if not change:
            record_audit(actor=request.user, action="deposit_recorded_by_staff", target=obj, request=request)
            if form.cleaned_data.get("credit_now"):
                if not (request.user.is_superuser or request.user.has_perm("deposits.verify_deposit")):
                    self.message_user(request, "You do not have permission to verify deposits; it was left pending.", messages.WARNING)
                    return
                try:
                    verify_deposit(obj, request.user)
                    record_audit(actor=request.user, action="deposit_verified", target=obj, request=request)
                    self.message_user(request, f"{obj.reference} was verified and the account was credited.", messages.SUCCESS)
                except Exception as exc:
                    self.message_user(request, f"{obj.reference} was saved as pending: {exc}", messages.ERROR)

    def has_delete_permission(self, request, obj=None):
        # A verified deposit is tied to a posted ledger transaction and must be kept.
        if obj is not None and obj.status == Deposit.Status.VERIFIED:
            return False
        return super().has_delete_permission(request, obj)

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
