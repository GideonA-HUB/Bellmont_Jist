from django.contrib import admin, messages

from apps.audit.services import record_audit
from apps.loans.models import LoanApplication, LoanRepayment
from apps.loans.views import disburse_loan, review_loan


@admin.register(LoanApplication)
class LoanApplicationAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "loan_type", "amount", "currency", "status", "term_months", "created_at")
    list_filter = ("status", "loan_type", "currency")
    search_fields = ("customer__email", "purpose")
    readonly_fields = ("outstanding_principal", "disbursement", "created_at", "reviewed_at", "disbursed_at")
    actions = ["mark_review", "approve_selected", "decline_selected", "disburse_selected"]
    date_hierarchy = "created_at"

    @admin.action(description="Mark selected loans under review")
    def mark_review(self, request, queryset):
        queryset.filter(status=LoanApplication.Status.PENDING).update(status=LoanApplication.Status.UNDER_REVIEW)

    @admin.action(description="Approve selected loans")
    def approve_selected(self, request, queryset):
        for loan in queryset:
            try:
                review_loan(loan, request.user, approve=True, rate=loan.approved_rate, notes="Approved in administration.")
                record_audit(actor=request.user, action="loan_approved", target=loan, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)

    @admin.action(description="Decline selected loans")
    def decline_selected(self, request, queryset):
        for loan in queryset:
            try:
                review_loan(loan, request.user, approve=False, notes="Declined in administration.")
                record_audit(actor=request.user, action="loan_declined", target=loan, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)

    @admin.action(description="Disburse selected approved loans")
    def disburse_selected(self, request, queryset):
        for loan in queryset:
            try:
                disburse_loan(loan, request.user)
                record_audit(actor=request.user, action="loan_disbursed", target=loan, request=request)
            except Exception as exc:
                self.message_user(request, str(exc), messages.ERROR)


@admin.register(LoanRepayment)
class LoanRepaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "loan", "amount", "created_at")
    readonly_fields = ("loan", "transaction", "amount", "created_at")

    def has_add_permission(self, request):
        return False
