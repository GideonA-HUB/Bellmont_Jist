from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import pin_matches
from apps.banking.models import Transaction
from apps.banking.services import InsufficientFunds, LedgerError, credit_customer, debit_customer
from apps.banking.views import money_str, primary_account
from apps.core.constants import money
from apps.core.crypto import new_reference
from apps.core.permissions import IsEmailVerified
from apps.loans.models import LoanApplication, LoanRepayment
from apps.notifications.models import Notification
from apps.notifications.services import notify


def serialize_loan(item: LoanApplication) -> dict:
    return {
        "id": item.id,
        "loan_type": item.loan_type,
        "amount": money_str(item.amount),
        "currency": item.currency,
        "purpose": item.purpose,
        "term_months": item.term_months,
        "status": item.status,
        "approved_rate": str(item.approved_rate) if item.approved_rate is not None else None,
        "outstanding_principal": money_str(item.outstanding_principal),
        "decision_notes": item.decision_notes,
        "account_number": item.account.account_number,
        "created_at": item.created_at.isoformat(),
        "reviewed_at": item.reviewed_at.isoformat() if item.reviewed_at else None,
        "disbursed_at": item.disbursed_at.isoformat() if item.disbursed_at else None,
        "repayments": [
            {"id": repayment.id, "amount": money_str(repayment.amount), "created_at": repayment.created_at.isoformat()}
            for repayment in item.repayments.all()
        ],
    }


class LoanListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        loans = LoanApplication.objects.filter(customer=request.user).prefetch_related("repayments").select_related("account")
        return Response({"results": [serialize_loan(item) for item in loans]})

    def post(self, request):
        if not request.user.email_verified:
            raise ValidationError({"detail": "Verify your email before applying for a loan."})
        profile = request.user.profile
        if profile.kyc_status != profile.KycStatus.VERIFIED:
            raise ValidationError({"detail": "Identity verification must be approved before a loan request."})
        account = primary_account(request.user)
        if account is None:
            raise ValidationError({"account_id": "Account not found."})
        amount = money(request.data.get("amount") or 0)
        if amount <= 0:
            raise ValidationError({"amount": "Enter an amount greater than zero."})
        loan_type = request.data.get("loan_type")
        if loan_type not in LoanApplication.LoanType.values:
            raise ValidationError({"loan_type": "Choose a loan type."})
        try:
            term = int(request.data.get("term_months") or 0)
        except (TypeError, ValueError):
            term = 0
        if term < 1 or term > 360:
            raise ValidationError({"term_months": "Choose a repayment period between 1 and 360 months."})
        purpose = str(request.data.get("purpose") or "").strip()
        if len(purpose) < 10:
            raise ValidationError({"purpose": "Describe the purpose of the loan."})
        loan = LoanApplication.objects.create(
            customer=request.user,
            account=account,
            loan_type=loan_type,
            amount=amount,
            currency=account.currency,
            purpose=purpose,
            term_months=term,
        )
        notify(
            request.user,
            title="Loan request received",
            body="Your application is pending review. Approval requires an authorized decision.",
            category=Notification.Category.ACCOUNT,
            link="/app/loans/history",
        )
        return Response(serialize_loan(loan), status=201)


class LoanDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        loan = (
            LoanApplication.objects.filter(customer=request.user, pk=pk)
            .prefetch_related("repayments")
            .select_related("account")
            .first()
        )
        if loan is None:
            return Response({"detail": "Loan not found.", "errors": {}}, status=404)
        return Response(serialize_loan(loan))


class LoanRepayView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    @transaction.atomic
    def post(self, request, pk):
        loan = LoanApplication.objects.select_for_update().filter(customer=request.user, pk=pk).first()
        if loan is None:
            return Response({"detail": "Loan not found.", "errors": {}}, status=404)
        if loan.status != LoanApplication.Status.DISBURSED:
            raise ValidationError({"detail": "Only a disbursed loan can be repaid."})
        if not pin_matches(request.user, str(request.data.get("pin") or "")):
            raise ValidationError({"pin": "Transaction PIN is incorrect."})
        amount = money(request.data.get("amount") or 0)
        if amount <= 0 or amount > loan.outstanding_principal:
            raise ValidationError({"amount": "Enter a repayment amount within the outstanding principal."})
        txn = Transaction.objects.create(
            reference=new_reference("RPY"),
            account=loan.account,
            customer=request.user,
            type=Transaction.Type.WITHDRAWAL,
            direction=Transaction.Direction.DEBIT,
            amount=amount,
            currency=loan.currency,
            description=f"Loan repayment {loan.id}",
            status=Transaction.Status.COMPLETED,
            posted_at=timezone.now(),
        )
        try:
            debit_customer(
                account_id=loan.account_id,
                amount=amount,
                txn=txn,
                description=txn.description,
                system_code="LOAN_RECEIVABLE",
            )
        except (InsufficientFunds, LedgerError) as exc:
            txn.status = Transaction.Status.FAILED
            txn.save(update_fields=["status"])
            raise ValidationError({"detail": str(exc)}) from exc
        LoanRepayment.objects.create(loan=loan, transaction=txn, amount=amount)
        loan.outstanding_principal = money(loan.outstanding_principal - amount)
        if loan.outstanding_principal == Decimal("0.00"):
            loan.status = LoanApplication.Status.REPAID
        loan.save(update_fields=["outstanding_principal", "status"])
        notify(request.user, title="Loan repayment received", body=f"{money_str(amount)} {loan.currency} was applied.", category=Notification.Category.TRANSACTION)
        return Response(serialize_loan(loan))


@transaction.atomic
def review_loan(loan: LoanApplication, actor, *, approve: bool, rate=None, notes="") -> LoanApplication:
    if loan.status not in {LoanApplication.Status.PENDING, LoanApplication.Status.UNDER_REVIEW}:
        raise APIException("Only a pending loan can be decided.")
    loan.status = LoanApplication.Status.APPROVED if approve else LoanApplication.Status.DECLINED
    loan.decision_notes = notes
    loan.reviewed_at = timezone.now()
    if approve:
        loan.approved_rate = rate
    loan.save()
    notify(
        loan.customer,
        title="Loan approved" if approve else "Loan declined",
        body=notes or ("Your loan was approved and is awaiting disbursement." if approve else "Your loan request was declined."),
        category=Notification.Category.ACCOUNT,
    )
    return loan


@transaction.atomic
def disburse_loan(loan: LoanApplication, actor) -> LoanApplication:
    if loan.status != LoanApplication.Status.APPROVED:
        raise APIException("Only an approved loan can be disbursed.")
    txn = Transaction.objects.create(
        reference=new_reference("LON"),
        account=loan.account,
        customer=loan.customer,
        type=Transaction.Type.ADJUSTMENT,
        direction=Transaction.Direction.CREDIT,
        amount=loan.amount,
        currency=loan.currency,
        description=f"Loan disbursement {loan.id}",
        status=Transaction.Status.COMPLETED,
        posted_at=timezone.now(),
        metadata={"loan_id": loan.id},
    )
    credit_customer(
        account_id=loan.account_id,
        amount=loan.amount,
        txn=txn,
        description=txn.description,
        system_code="LOAN_RECEIVABLE",
    )
    loan.status = LoanApplication.Status.DISBURSED
    loan.outstanding_principal = loan.amount
    loan.disbursement = txn
    loan.disbursed_at = timezone.now()
    loan.save()
    notify(loan.customer, title="Loan disbursed", body=f"{money_str(loan.amount)} {loan.currency} was credited to your account.", category=Notification.Category.ACCOUNT)
    return loan
