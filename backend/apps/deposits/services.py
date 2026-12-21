from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import record_audit
from apps.banking.models import Transaction
from apps.banking.services import LedgerError, credit_customer
from apps.banking.views import money_str, primary_account
from apps.core.constants import money
from apps.core.crypto import new_reference
from apps.core.pagination import StandardPagination
from apps.core.permissions import IsEmailVerified
from apps.deposits.models import Deposit
from apps.notifications.models import Notification
from apps.notifications.services import notify

SANDBOX_INSTRUCTIONS = (
    "Sandbox funding instructions\n"
    "Account name: Bellmont Trust Bank Sandbox Clearing\n"
    "Account number: 0000000001\n"
    "Bank: Bellmont Trust Bank Sandbox\n"
    "This is not a live bank account. A deposit increases the available balance only after "
    "an authorized officer verifies it in the sandbox. No payment gateway is configured."
)


def serialize_deposit(item: Deposit) -> dict:
    return {
        "id": item.id,
        "reference": item.reference,
        "method": item.method,
        "amount": money_str(item.amount),
        "currency": item.currency,
        "status": item.status,
        "instructions": item.instructions,
        "description": item.description,
        "account_number": item.account.account_number,
        "transaction_reference": item.transaction.reference if item.transaction else "",
        "created_at": item.created_at.isoformat(),
        "verified_at": item.verified_at.isoformat() if item.verified_at else None,
        "sandbox": True,
    }


class DepositListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsEmailVerified()]
        return super().get_permissions()

    def get(self, request):
        qs = Deposit.objects.filter(customer=request.user).select_related("account", "transaction")
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response([serialize_deposit(item) for item in page])

    def post(self, request):
        account = primary_account(request.user)
        if request.data.get("account_id"):
            from apps.banking.models import BankAccount

            account = BankAccount.objects.filter(customer=request.user, pk=request.data.get("account_id")).first()
        if account is None:
            raise ValidationError({"account_id": "Account not found."})
        amount = money(request.data.get("amount") or 0)
        if amount <= 0:
            raise ValidationError({"amount": "Enter an amount greater than zero."})
        method = request.data.get("method") or Deposit.Method.BANK_TRANSFER
        if method not in Deposit.Method.values:
            raise ValidationError({"method": "Choose a supported deposit method."})
        if method == Deposit.Method.PAYMENT_GATEWAY:
            raise ValidationError(
                {"method": "No payment gateway is configured. Use bank transfer instructions and wait for verification."}
            )
        description = str(request.data.get("description") or "").strip()[:255]
        deposit = Deposit.objects.create(
            customer=request.user,
            account=account,
            method=method,
            amount=amount,
            currency=account.currency,
            reference=new_reference("DEP"),
            description=description,
            instructions=SANDBOX_INSTRUCTIONS,
            status=Deposit.Status.PENDING,
        )
        notify(
            request.user,
            title="Deposit awaiting verification",
            body=f"{deposit.reference} for {money_str(amount)} {account.currency} is pending. Your balance has not changed.",
            category=Notification.Category.DEPOSIT,
            link="/app/deposits",
        )
        record_audit(actor=request.user, action="deposit_requested", target=deposit, request=request)
        return Response(serialize_deposit(deposit), status=201)


class DepositDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        item = Deposit.objects.filter(customer=request.user, pk=pk).select_related("account", "transaction").first()
        if item is None:
            return Response({"detail": "Deposit not found.", "errors": {}}, status=404)
        return Response(serialize_deposit(item))


@transaction.atomic
def verify_deposit(deposit: Deposit, actor, effective_at=None) -> Deposit:
    if deposit.status != Deposit.Status.PENDING:
        raise APIException("Only a pending deposit can be verified.")
    effective_at = effective_at or timezone.now()
    txn = Transaction.objects.create(
        reference=deposit.reference,
        account=deposit.account,
        customer=deposit.customer,
        type=Transaction.Type.DEPOSIT,
        direction=Transaction.Direction.CREDIT,
        amount=deposit.amount,
        currency=deposit.currency,
        description=deposit.description or deposit.reference,
        status=Transaction.Status.COMPLETED,
        created_at=effective_at,
        posted_at=effective_at,
        counterparty_name="Sandbox clearing",
    )
    try:
        credit_customer(
            account_id=deposit.account_id,
            amount=deposit.amount,
            txn=txn,
            description=txn.description,
            system_code="CASH_CLEARING",
        )
    except LedgerError as exc:
        raise APIException(str(exc)) from exc
    deposit.status = Deposit.Status.VERIFIED
    deposit.transaction = txn
    deposit.verified_by = actor
    deposit.verified_at = effective_at
    deposit.save(update_fields=["status", "transaction", "verified_by", "verified_at"])
    txn.ledger_lines.update(created_at=effective_at)
    notify(
        deposit.customer,
        title="Deposit verified",
        body=f"{money_str(deposit.amount)} {deposit.currency} is now available.",
        category=Notification.Category.DEPOSIT,
        link="/app/deposits",
    )
    return deposit


@transaction.atomic
def reject_deposit(deposit: Deposit, actor) -> Deposit:
    if deposit.status != Deposit.Status.PENDING:
        raise APIException("Only a pending deposit can be rejected.")
    deposit.status = Deposit.Status.REJECTED
    deposit.verified_by = actor
    deposit.verified_at = timezone.now()
    deposit.save(update_fields=["status", "verified_by", "verified_at"])
    notify(
        deposit.customer,
        title="Deposit rejected",
        body=f"{deposit.reference} was not verified. The available balance was not changed.",
        category=Notification.Category.DEPOSIT,
    )
    return deposit
