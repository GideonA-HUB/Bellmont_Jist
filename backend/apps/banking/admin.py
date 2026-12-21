from django.contrib import admin

from apps.banking.models import (
    AccountType,
    BankAccount,
    FeeSchedule,
    IdempotencyRecord,
    LedgerLine,
    SystemAccount,
    Transaction,
)
from apps.banking.services import ensure_system_accounts, generate_account_number
from apps.core.constants import DEFAULT_TRANSACTION_LIMITS


@admin.register(AccountType)
class AccountTypeAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "is_active")
    search_fields = ("name", "code")


@admin.register(BankAccount)
class BankAccountAdmin(admin.ModelAdmin):
    list_display = (
        "account_number",
        "customer",
        "currency",
        "status",
        "available_balance",
        "ledger_balance",
        "held_balance",
        "transaction_limit",
    )
    list_filter = ("status", "currency", "account_type")
    search_fields = ("account_number", "customer__email", "customer__profile__customer_number")
    readonly_fields = (
        "account_number",
        "ledger_balance",
        "available_balance",
        "held_balance",
        "opened_at",
        "updated_at",
    )
    fields = (
        "customer",
        "account_type",
        "account_number",
        "currency",
        "status",
        "ledger_balance",
        "available_balance",
        "held_balance",
        "transaction_limit",
        "daily_limit",
        "opened_at",
        "updated_at",
    )

    add_fields = (
        "customer",
        "account_type",
        "currency",
        "status",
        "transaction_limit",
        "daily_limit",
    )

    def get_fields(self, request, obj=None):
        # Opening an account only needs the account set-up fields. Balances always start at zero
        # and can only change through ledger postings (deposits, transfers, loans).
        return self.add_fields if obj is None else self.fields

    def get_changeform_initial_data(self, request):
        initial = super().get_changeform_initial_data(request)
        initial.setdefault("currency", "USD")
        initial.setdefault("transaction_limit", DEFAULT_TRANSACTION_LIMITS["USD"])
        initial.setdefault("daily_limit", DEFAULT_TRANSACTION_LIMITS["USD"] * 2)
        account_type = AccountType.objects.filter(is_active=True).first()
        if account_type:
            initial.setdefault("account_type", account_type.pk)
        return initial

    def save_model(self, request, obj, form, change):
        if not change:
            ensure_system_accounts(obj.currency)
            obj.account_number = generate_account_number()
        super().save_model(request, obj, form, change)


class LedgerLineInline(admin.TabularInline):
    model = LedgerLine
    extra = 0
    can_delete = False
    readonly_fields = ("bank_account", "system_account", "direction", "amount", "currency", "description", "created_at")


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer", "type", "direction", "amount", "fee", "currency", "status", "created_at")
    list_filter = ("type", "status", "direction", "currency")
    search_fields = ("reference", "customer__email", "counterparty_name", "description")
    readonly_fields = [field.name for field in Transaction._meta.fields]
    inlines = [LedgerLineInline]
    date_hierarchy = "created_at"

    def get_fields(self, request, obj=None):
        if obj is None:
            return ()
        return ("reference", "customer", "account", "type", "direction", "amount", "fee", "currency", "description", "status", "created_at", "posted_at", "counterparty_name", "counterparty_account", "metadata")

    def get_readonly_fields(self, request, obj=None):
        if obj is None:
            return tuple(field.name for field in Transaction._meta.fields)
        return ("reference", "customer", "account", "type", "direction", "amount", "fee", "currency", "counterparty_name", "counterparty_account", "metadata")

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if change:
            obj.ledger_lines.update(created_at=obj.posted_at or obj.created_at)
            deposit = getattr(obj, "deposit", None)
            if deposit is not None:
                effective_at = obj.posted_at or obj.created_at
                deposit.description = obj.description
                deposit.verified_at = effective_at
                deposit.save(update_fields=["description", "verified_at"])

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return super().has_change_permission(request, obj)

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(LedgerLine)
class LedgerLineAdmin(admin.ModelAdmin):
    list_display = ("id", "transaction", "direction", "amount", "currency", "created_at")
    list_filter = ("direction", "currency")
    search_fields = ("transaction__reference",)
    readonly_fields = [field.name for field in LedgerLine._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SystemAccount)
class SystemAccountAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "currency", "category", "normal", "balance")
    list_filter = ("currency", "category")
    readonly_fields = ("code", "name", "currency", "category", "normal", "balance", "updated_at")

    def has_add_permission(self, request):
        return False


@admin.register(FeeSchedule)
class FeeScheduleAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "currency", "flat_fee", "percent_fee", "active")
    list_filter = ("currency", "active")


@admin.register(IdempotencyRecord)
class IdempotencyRecordAdmin(admin.ModelAdmin):
    list_display = ("customer", "key", "path", "response_status", "created_at")
    search_fields = ("key", "customer__email")
    readonly_fields = ("created_at",)
