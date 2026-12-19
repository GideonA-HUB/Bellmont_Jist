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

    def has_add_permission(self, request):
        return False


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

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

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
    readonly_fields = [field.name for field in IdempotencyRecord._meta.fields]

    def has_add_permission(self, request):
        return False
