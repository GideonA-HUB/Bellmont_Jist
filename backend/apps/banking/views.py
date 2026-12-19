from decimal import Decimal
from zoneinfo import ZoneInfo

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Sum
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.banking.models import BankAccount, Transaction
from apps.core.constants import resolve_timezone
from apps.core.pagination import StandardPagination


def money_str(value) -> str:
    return f"{Decimal(value):.2f}"


class AccountSerializerMixin:
    def account_payload(self, account: BankAccount) -> dict:
        return {
            "id": account.id,
            "account_number": account.account_number,
            "currency": account.currency,
            "status": account.status,
            "account_type": account.account_type.name,
            "ledger_balance": money_str(account.ledger_balance),
            "available_balance": money_str(account.available_balance),
            "held_balance": money_str(account.held_balance),
            "transaction_limit": money_str(account.transaction_limit),
            "daily_limit": money_str(account.daily_limit),
            "opened_at": account.opened_at.isoformat(),
        }


def primary_account(user) -> BankAccount | None:
    return (
        BankAccount.objects.filter(customer=user)
        .select_related("account_type")
        .order_by("id")
        .first()
    )


def month_bounds(user, request):
    name = request.query_params.get("timezone") or user.timezone or "UTC"
    try:
        zone = resolve_timezone(name)
    except DjangoValidationError:
        zone = ZoneInfo("UTC")
        name = "UTC"
    local_now = timezone.now().astimezone(zone)
    start = local_now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if start.month == 12:
        end = start.replace(year=start.year + 1, month=1)
    else:
        end = start.replace(month=start.month + 1)
    return start, end, local_now, name


class AccountListView(AccountSerializerMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        accounts = BankAccount.objects.filter(customer=request.user).select_related("account_type")
        return Response({"results": [self.account_payload(account) for account in accounts]})


class AccountDetailView(AccountSerializerMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        account = BankAccount.objects.filter(customer=request.user, pk=pk).select_related("account_type").first()
        if account is None:
            return Response({"detail": "Account not found.", "errors": {}}, status=404)
        return Response(self.account_payload(account))


class AccountSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        account = primary_account(request.user)
        if account is None:
            return Response({"detail": "No account is open yet.", "errors": {}}, status=404)
        start, end, _local_now, zone_name = month_bounds(request.user, request)
        completed = Transaction.objects.filter(
            account=account,
            status=Transaction.Status.COMPLETED,
            created_at__gte=start,
            created_at__lt=end,
        )
        income = completed.filter(direction=Transaction.Direction.CREDIT).aggregate(total=Sum("amount"))["total"] or Decimal("0")
        outgoing = completed.filter(direction=Transaction.Direction.DEBIT).aggregate(total=Sum("amount"))["total"] or Decimal("0")
        pending = Transaction.objects.filter(account=account, status=Transaction.Status.PENDING)
        volume = Transaction.objects.filter(account=account, status=Transaction.Status.COMPLETED).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0")
        return Response(
            {
                "account_id": account.id,
                "account_number": account.account_number,
                "currency": account.currency,
                "status": account.status,
                "available_balance": money_str(account.available_balance),
                "ledger_balance": money_str(account.ledger_balance),
                "held_balance": money_str(account.held_balance),
                "monthly_income": money_str(income),
                "monthly_outgoing": money_str(outgoing),
                "transaction_limit": money_str(account.transaction_limit),
                "pending_transactions": pending.count(),
                "pending_amount": money_str(pending.aggregate(total=Sum("amount"))["total"] or Decimal("0")),
                "transaction_volume": money_str(volume),
                "completed_count": Transaction.objects.filter(account=account, status=Transaction.Status.COMPLETED).count(),
                "timezone": zone_name,
                "sandbox": True,
            }
        )


class TransactionListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Transaction.objects.filter(customer=request.user)
        search = request.query_params.get("search")
        if search:
            from django.db.models import Q

            qs = qs.filter(
                Q(reference__icontains=search)
                | Q(description__icontains=search)
                | Q(counterparty_name__icontains=search)
            )
        for field in ("type", "status", "direction"):
            value = request.query_params.get(field)
            if value:
                qs = qs.filter(**{field: value})
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        data = [serialize_transaction(item) for item in page]
        return paginator.get_paginated_response(data)


class TransactionDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        item = Transaction.objects.filter(customer=request.user, pk=pk).first()
        if item is None:
            return Response({"detail": "Transaction not found.", "errors": {}}, status=404)
        return Response(serialize_transaction(item, detail=True))


class TransactionReceiptView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        item = Transaction.objects.filter(customer=request.user, pk=pk).first()
        if item is None:
            return Response({"detail": "Transaction not found.", "errors": {}}, status=404)
        payload = serialize_transaction(item, detail=True)
        payload["receipt"] = True
        payload["sandbox"] = True
        payload["notice"] = "Sandbox receipt. This is not a live banking settlement record."
        return Response(payload)


def serialize_transaction(item: Transaction, detail: bool = False) -> dict:
    data = {
        "id": item.id,
        "reference": item.reference,
        "type": item.type,
        "direction": item.direction,
        "amount": money_str(item.amount),
        "fee": money_str(item.fee),
        "currency": item.currency,
        "description": item.description,
        "status": item.status,
        "counterparty_name": item.counterparty_name,
        "created_at": item.created_at.isoformat(),
    }
    if detail:
        data["counterparty_account"] = item.counterparty_account
        data["posted_at"] = item.posted_at.isoformat() if item.posted_at else None
        data["metadata"] = item.metadata
        data["account_number"] = item.account.account_number
    return data
