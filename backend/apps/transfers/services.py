from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import pin_matches
from apps.audit.services import record_audit
from apps.banking.idempotency import begin_idempotency, finish_idempotency
from apps.banking.models import BankAccount, Transaction
from apps.banking.services import (
    InsufficientFunds,
    LedgerError,
    _enforce_limits,
    move_internal,
    place_hold,
    quote_fee,
    release_hold,
    settle_hold,
)
from apps.banking.views import money_str, primary_account
from apps.core.constants import SANDBOX_BANKS, money
from apps.core.crypto import new_reference
from apps.core.pagination import StandardPagination
from apps.core.permissions import IsEmailVerified, IsKycVerified
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.transfers.models import Beneficiary, InternationalTransfer, LocalTransfer


class FinancialThrottle:
    scope = "financial"


def bank_by_code(code: str) -> dict | None:
    return next((item for item in SANDBOX_BANKS if item["code"] == code), None)


def source_for(user, account_id=None) -> BankAccount:
    qs = BankAccount.objects.filter(customer=user)
    account = qs.filter(pk=account_id).first() if account_id else primary_account(user)
    if account is None:
        raise ValidationError({"account_id": "Account not found."})
    return account


class LocalQuoteView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    def post(self, request):
        account = source_for(request.user, request.data.get("account_id"))
        amount = money(request.data.get("amount") or 0)
        bank = bank_by_code(str(request.data.get("bank_code", "")))
        if bank is None:
            raise ValidationError({"bank_code": "Choose a supported sandbox bank."})
        fee = quote_fee("local_transfer", account.currency, amount)
        return Response(
            {
                "amount": money_str(amount),
                "fee": money_str(fee),
                "total_debit": money_str(amount + fee),
                "currency": account.currency,
                "destination_bank": bank["name"],
                "internal": bank["internal"],
                "sandbox": True,
            }
        )


class LocalTransferView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified, IsKycVerified]

    def post(self, request):
        key = request.headers.get("Idempotency-Key", "")
        record = begin_idempotency(user=request.user, key=key, path=request.path)
        if record and record.response_status:
            return Response(record.response_body, status=record.response_status)
        try:
            body, status_code = self._execute(request)
        except Exception:
            if record and record.response_status == 0:
                record.delete()
            raise
        finish_idempotency(record, status_code, body)
        return Response(body, status=status_code)

    @transaction.atomic
    def _execute(self, request):
        data = request.data
        account = source_for(request.user, data.get("account_id"))
        amount = money(data.get("amount") or 0)
        if amount <= 0:
            raise ValidationError({"amount": "Enter an amount greater than zero."})
        currency = data.get("currency") or account.currency
        if currency != account.currency:
            raise ValidationError({"currency": "Currency must match the source account. Conversion is not available."})
        pin = str(data.get("pin") or "")
        if not pin_matches(request.user, pin):
            raise ValidationError({"pin": "Transaction PIN is incorrect."})
        bank = bank_by_code(str(data.get("bank_code") or ""))
        if bank is None:
            raise ValidationError({"bank_code": "Choose a supported sandbox bank."})
        account_number = str(data.get("account_number") or "").strip()
        beneficiary_name = str(data.get("beneficiary_name") or "").strip()
        if not account_number or not beneficiary_name:
            raise ValidationError({"detail": "Beneficiary name and account number are required."})
        fee = quote_fee("local_transfer", account.currency, amount)
        total = money(amount + fee)
        try:
            _enforce_limits(account, total, request.user.timezone)
        except LedgerError as exc:
            raise ValidationError({"amount": str(exc)}) from exc

        destination = None
        if bank["internal"]:
            destination = BankAccount.objects.filter(account_number=account_number, status=BankAccount.Status.ACTIVE).first()
            if destination is None:
                raise ValidationError({"account_number": "No active Bellmont account matches that number."})
            if destination.customer_id == request.user.id:
                raise ValidationError({"account_number": "Choose a different destination account."})
            expected = destination.customer.full_name.lower()
            if beneficiary_name.lower() not in {expected, destination.customer.first_name.lower()}:
                if beneficiary_name.lower() != expected:
                    raise ValidationError({"beneficiary_name": "Beneficiary name does not match the account holder."})

        reference = new_reference("LOC")
        txn = Transaction.objects.create(
            reference=reference,
            account=account,
            customer=request.user,
            type=Transaction.Type.LOCAL_TRANSFER,
            direction=Transaction.Direction.DEBIT,
            amount=amount,
            fee=fee,
            currency=account.currency,
            description=str(data.get("description") or "Local transfer")[:255],
            status=Transaction.Status.COMPLETED if destination else Transaction.Status.PENDING,
            idempotency_key=request.headers.get("Idempotency-Key"),
            counterparty_name=beneficiary_name,
            counterparty_account=account_number,
        )
        try:
            if destination:
                move_internal(
                    source_id=account.id,
                    dest_id=destination.id,
                    amount=amount,
                    fee=fee,
                    txn=txn,
                    description=txn.description,
                )
                incoming = Transaction.objects.create(
                    reference=new_reference("IN"),
                    account=destination,
                    customer=destination.customer,
                    type=Transaction.Type.LOCAL_TRANSFER,
                    direction=Transaction.Direction.CREDIT,
                    amount=amount,
                    fee=Decimal("0.00"),
                    currency=destination.currency,
                    description=f"Transfer from {request.user.full_name}",
                    status=Transaction.Status.COMPLETED,
                    counterparty_name=request.user.full_name,
                    counterparty_account=account.account_number,
                    posted_at=timezone.now(),
                    metadata={"source_reference": reference},
                )
                notify(
                    destination.customer,
                    title="Transfer received",
                    body=f"{money_str(amount)} {destination.currency} was credited from {request.user.full_name}.",
                    category=Notification.Category.TRANSFER,
                    link="/app/transactions",
                )
                txn.posted_at = timezone.now()
                txn.metadata = {"incoming_reference": incoming.reference}
                txn.save(update_fields=["posted_at", "metadata"])
                status_value = LocalTransfer.Status.COMPLETED
            else:
                place_hold(account_id=account.id, total=total)
                status_value = LocalTransfer.Status.PENDING
        except (InsufficientFunds, LedgerError) as exc:
            txn.status = Transaction.Status.FAILED
            txn.save(update_fields=["status"])
            raise ValidationError({"detail": str(exc)}) from exc

        transfer = LocalTransfer.objects.create(
            customer=request.user,
            source_account=account,
            destination_account=destination,
            beneficiary_name=beneficiary_name,
            destination_bank=bank["name"],
            bank_code=bank["code"],
            account_number=account_number,
            amount=amount,
            fee=fee,
            currency=account.currency,
            description=txn.description,
            status=status_value,
            is_internal=bool(destination),
            transaction=txn,
        )
        if data.get("save_beneficiary"):
            Beneficiary.objects.get_or_create(
                owner=request.user,
                bank_code=bank["code"],
                account_number=account_number,
                defaults={
                    "name": beneficiary_name,
                    "bank_name": bank["name"],
                    "currency": account.currency,
                },
            )
        notify(
            request.user,
            title="Local transfer submitted" if not destination else "Local transfer completed",
            body=(
                f"{money_str(amount)} {account.currency} is held pending sandbox clearing."
                if not destination
                else f"{money_str(amount)} {account.currency} was sent to {beneficiary_name}."
            ),
            category=Notification.Category.TRANSFER,
            link="/app/transfers/history",
        )
        record_audit(actor=request.user, action="local_transfer", target=transfer, request=request)
        body = serialize_local(transfer)
        body["detail"] = (
            "Transfer completed on the sandbox ledger."
            if destination
            else "Transfer is pending. Funds are held until an authorized sandbox clearing decision."
        )
        return body, 201


class InternationalQuoteView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    def post(self, request):
        account = source_for(request.user, request.data.get("account_id"))
        amount = money(request.data.get("amount") or 0)
        payout = request.data.get("payout_currency") or account.currency
        fee = quote_fee("international_transfer", account.currency, amount)
        same = payout == account.currency
        return Response(
            {
                "amount": money_str(amount),
                "fee": money_str(fee),
                "total_debit": money_str(amount + fee),
                "currency": account.currency,
                "payout_currency": payout,
                "exchange_rate": "1.00000000" if same else None,
                "provider_configured": False,
                "sandbox": True,
                "notice": (
                    "No verified FX provider is configured. Cross-currency wires cannot be priced or settled."
                    if not same
                    else "Sandbox quote. Settlement still requires an authorized provider confirmation."
                ),
            }
        )


class InternationalTransferView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified, IsKycVerified]

    def post(self, request):
        key = request.headers.get("Idempotency-Key", "")
        record = begin_idempotency(user=request.user, key=key, path=request.path)
        if record and record.response_status:
            return Response(record.response_body, status=record.response_status)
        try:
            body = self._execute(request)
        except Exception:
            if record and record.response_status == 0:
                record.delete()
            raise
        finish_idempotency(record, 201, body)
        return Response(body, status=201)

    @transaction.atomic
    def _execute(self, request):
        data = request.data
        account = source_for(request.user, data.get("account_id"))
        amount = money(data.get("amount") or 0)
        if amount <= 0:
            raise ValidationError({"amount": "Enter an amount greater than zero."})
        payout = data.get("payout_currency") or account.currency
        if payout != account.currency:
            raise ValidationError(
                {"payout_currency": "A verified exchange-rate provider is not configured. Cross-currency wires are unavailable."}
            )
        if not pin_matches(request.user, str(data.get("pin") or "")):
            raise ValidationError({"pin": "Transaction PIN is incorrect."})
        required = [
            "beneficiary_name",
            "beneficiary_country",
            "beneficiary_address",
            "bank_name",
            "bank_address",
            "iban_or_account",
            "swift_bic",
            "purpose",
        ]
        missing = {field: ["This field is required."] for field in required if not str(data.get(field) or "").strip()}
        if missing:
            raise ValidationError(missing)
        swift = str(data["swift_bic"]).strip().upper()
        if len(swift) not in {8, 11} or not swift.isalnum():
            raise ValidationError({"swift_bic": "Enter an 8 or 11 character SWIFT/BIC."})
        fee = quote_fee("international_transfer", account.currency, amount)
        total = money(amount + fee)
        try:
            _enforce_limits(account, total, request.user.timezone)
            place_hold(account_id=account.id, total=total)
        except LedgerError as exc:
            raise ValidationError({"detail": str(exc)}) from exc
        txn = Transaction.objects.create(
            reference=new_reference("WIR"),
            account=account,
            customer=request.user,
            type=Transaction.Type.INTERNATIONAL_TRANSFER,
            direction=Transaction.Direction.DEBIT,
            amount=amount,
            fee=fee,
            currency=account.currency,
            description=str(data.get("description") or data["purpose"])[:255],
            status=Transaction.Status.PENDING,
            idempotency_key=request.headers.get("Idempotency-Key"),
            counterparty_name=str(data["beneficiary_name"])[:140],
            counterparty_account=str(data["iban_or_account"])[:64],
            metadata={"swift_bic": swift, "provider_configured": False},
        )
        transfer = InternationalTransfer.objects.create(
            customer=request.user,
            source_account=account,
            beneficiary_name=data["beneficiary_name"],
            beneficiary_country=data["beneficiary_country"],
            beneficiary_address=data["beneficiary_address"],
            bank_name=data["bank_name"],
            bank_address=data["bank_address"],
            iban_or_account=data["iban_or_account"],
            swift_bic=swift,
            amount=amount,
            fee=fee,
            currency=account.currency,
            payout_currency=payout,
            purpose=data["purpose"],
            exchange_rate=None,
            description=txn.description,
            status=InternationalTransfer.Status.PENDING,
            transaction=txn,
        )
        notify(
            request.user,
            title="International wire submitted",
            body="Funds are reserved. The wire stays pending until an authorized provider confirmation is recorded.",
            category=Notification.Category.TRANSFER,
            link="/app/transfers/history",
        )
        record_audit(actor=request.user, action="international_transfer", target=transfer, request=request)
        body = serialize_wire(transfer)
        body["detail"] = "Wire submitted and held. It has not settled."
        return body


class TransferHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        local = [serialize_local(item) for item in LocalTransfer.objects.filter(customer=request.user)]
        wires = [serialize_wire(item) for item in InternationalTransfer.objects.filter(customer=request.user)]
        items = sorted(local + wires, key=lambda item: item["created_at"], reverse=True)
        return Response({"results": items})


class LocalHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = LocalTransfer.objects.filter(customer=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response([serialize_local(item) for item in page])


class InternationalHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = InternationalTransfer.objects.filter(customer=request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response([serialize_wire(item) for item in page])


class BeneficiaryListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = Beneficiary.objects.filter(owner=request.user)
        return Response(
            {
                "results": [
                    {
                        "id": item.id,
                        "name": item.name,
                        "bank_code": item.bank_code,
                        "bank_name": item.bank_name,
                        "account_number": item.account_number,
                        "currency": item.currency,
                    }
                    for item in items
                ]
            }
        )

    def post(self, request):
        bank = bank_by_code(str(request.data.get("bank_code") or ""))
        if bank is None:
            raise ValidationError({"bank_code": "Choose a supported sandbox bank."})
        item = Beneficiary.objects.create(
            owner=request.user,
            name=str(request.data.get("name") or "").strip(),
            bank_code=bank["code"],
            bank_name=bank["name"],
            account_number=str(request.data.get("account_number") or "").strip(),
            currency=request.data.get("currency") or "USD",
        )
        return Response({"id": item.id, "name": item.name}, status=201)


def serialize_local(item: LocalTransfer) -> dict:
    return {
        "id": item.id,
        "kind": "local",
        "reference": item.transaction.reference if item.transaction else "",
        "beneficiary_name": item.beneficiary_name,
        "destination_bank": item.destination_bank,
        "account_number": item.account_number,
        "amount": money_str(item.amount),
        "fee": money_str(item.fee),
        "currency": item.currency,
        "description": item.description,
        "status": item.status,
        "is_internal": item.is_internal,
        "created_at": item.created_at.isoformat(),
    }


def serialize_wire(item: InternationalTransfer) -> dict:
    return {
        "id": item.id,
        "kind": "international",
        "reference": item.transaction.reference if item.transaction else "",
        "beneficiary_name": item.beneficiary_name,
        "beneficiary_country": item.beneficiary_country,
        "bank_name": item.bank_name,
        "iban_or_account": item.iban_or_account,
        "swift_bic": item.swift_bic,
        "amount": money_str(item.amount),
        "fee": money_str(item.fee),
        "currency": item.currency,
        "payout_currency": item.payout_currency,
        "purpose": item.purpose,
        "exchange_rate": str(item.exchange_rate) if item.exchange_rate is not None else None,
        "status": item.status,
        "provider_configured": False,
        "created_at": item.created_at.isoformat(),
    }


@transaction.atomic
def complete_external_local(transfer: LocalTransfer, actor) -> None:
    if transfer.status != LocalTransfer.Status.PENDING or transfer.is_internal:
        raise APIException("Only a pending external local transfer can be completed.")
    txn = transfer.transaction
    settle_hold(
        account_id=transfer.source_account_id,
        principal=transfer.amount,
        fee=transfer.fee,
        txn=txn,
        description=transfer.description,
        clearing_code="TRANSFER_CLEARING",
    )
    txn.status = Transaction.Status.COMPLETED
    txn.posted_at = timezone.now()
    txn.save(update_fields=["status", "posted_at"])
    transfer.status = LocalTransfer.Status.COMPLETED
    transfer.save(update_fields=["status", "updated_at"])
    notify(transfer.customer, title="Local transfer completed", body=f"{txn.reference} has settled in the sandbox ledger.", category=Notification.Category.TRANSFER)


@transaction.atomic
def fail_external_local(transfer: LocalTransfer, actor) -> None:
    if transfer.status != LocalTransfer.Status.PENDING or transfer.is_internal:
        raise APIException("Only a pending external local transfer can be failed.")
    release_hold(account_id=transfer.source_account_id, total=money(transfer.amount + transfer.fee))
    txn = transfer.transaction
    txn.status = Transaction.Status.FAILED
    txn.save(update_fields=["status"])
    transfer.status = LocalTransfer.Status.FAILED
    transfer.save(update_fields=["status", "updated_at"])
    notify(transfer.customer, title="Local transfer failed", body=f"{txn.reference} failed and the hold was released.", category=Notification.Category.TRANSFER)


@transaction.atomic
def complete_wire(transfer: InternationalTransfer, actor) -> None:
    if transfer.status != InternationalTransfer.Status.PENDING:
        raise APIException("Only a pending wire can be completed.")
    txn = transfer.transaction
    settle_hold(
        account_id=transfer.source_account_id,
        principal=transfer.amount,
        fee=transfer.fee,
        txn=txn,
        description=transfer.description or transfer.purpose,
        clearing_code="TRANSFER_CLEARING",
    )
    txn.status = Transaction.Status.COMPLETED
    txn.posted_at = timezone.now()
    txn.save(update_fields=["status", "posted_at"])
    transfer.status = InternationalTransfer.Status.COMPLETED
    transfer.provider_reference = transfer.provider_reference or "SANDBOX-ADMIN"
    transfer.save(update_fields=["status", "provider_reference", "updated_at"])
    notify(transfer.customer, title="International wire completed", body=f"{txn.reference} was marked completed by an authorized officer.", category=Notification.Category.TRANSFER)


@transaction.atomic
def fail_wire(transfer: InternationalTransfer, actor) -> None:
    if transfer.status != InternationalTransfer.Status.PENDING:
        raise APIException("Only a pending wire can be failed.")
    release_hold(account_id=transfer.source_account_id, total=money(transfer.amount + transfer.fee))
    txn = transfer.transaction
    txn.status = Transaction.Status.FAILED
    txn.save(update_fields=["status"])
    transfer.status = InternationalTransfer.Status.FAILED
    transfer.save(update_fields=["status", "updated_at"])
    notify(transfer.customer, title="International wire failed", body=f"{txn.reference} failed and the hold was released.", category=Notification.Category.TRANSFER)
