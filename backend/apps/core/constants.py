from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.core.exceptions import ValidationError

TWOPLACES = Decimal("0.01")

CURRENCIES = [
    ("USD", "US Dollar"),
    ("EUR", "Euro"),
    ("GBP", "British Pound"),
    ("NGN", "Nigerian Naira"),
    ("CAD", "Canadian Dollar"),
    ("AUD", "Australian Dollar"),
]

CURRENCY_CODES = {code for code, _label in CURRENCIES}

DEFAULT_TRANSACTION_LIMITS = {
    "USD": Decimal("5000.00"),
    "EUR": Decimal("5000.00"),
    "GBP": Decimal("4000.00"),
    "NGN": Decimal("2000000.00"),
    "CAD": Decimal("5000.00"),
    "AUD": Decimal("5000.00"),
}

SANDBOX_BANKS = [
    {"code": "BTB", "name": "Bellmont Trust Bank", "internal": True},
    {"code": "SBX-NORTH", "name": "Sandbox North Clearing Bank", "internal": False},
    {"code": "SBX-HARBOR", "name": "Sandbox Harbor Mutual", "internal": False},
    {"code": "SBX-CEDAR", "name": "Sandbox Cedar Credit", "internal": False},
]

SYSTEM_ACCOUNTS = [
    ("CASH_CLEARING", "Cash clearing", "asset", "debit"),
    ("TRANSFER_CLEARING", "Outbound transfer clearing", "asset", "debit"),
    ("FEE_INCOME", "Fee income", "income", "credit"),
    ("LOAN_RECEIVABLE", "Loan receivable", "asset", "debit"),
    ("ADJUSTMENT", "Adjustment suspense", "liability", "credit"),
]


def money(value) -> Decimal:
    if isinstance(value, Decimal):
        amount = value
    else:
        amount = Decimal(str(value))
    return amount.quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def client_ip(request) -> str | None:
    if request is None:
        return None
    return request.META.get("REMOTE_ADDR")


def resolve_timezone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError as exc:
        raise ValidationError("Enter a valid IANA timezone.") from exc
