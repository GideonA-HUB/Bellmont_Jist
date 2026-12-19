import secrets
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import F, Sum
from django.utils import timezone

from apps.banking.models import (
    AccountType,
    BankAccount,
    FeeSchedule,
    LedgerLine,
    SystemAccount,
    Transaction,
)
from apps.core.constants import (
    CURRENCY_CODES,
    DEFAULT_TRANSACTION_LIMITS,
    SYSTEM_ACCOUNTS,
    money,
)


class LedgerError(Exception):
    pass


class InsufficientFunds(LedgerError):
    pass


def ensure_account_type() -> AccountType:
    account_type, _created = AccountType.objects.get_or_create(
        code="personal_checking",
        defaults={
            "name": "Personal Checking",
            "description": "Everyday sandbox checking account for personal banking.",
        },
    )
    return account_type


def ensure_system_accounts(currency: str) -> None:
    if currency not in CURRENCY_CODES:
        raise LedgerError("Unsupported currency.")
    for code, name, category, normal in SYSTEM_ACCOUNTS:
        SystemAccount.objects.get_or_create(
            code=code,
            currency=currency,
            defaults={"name": name, "category": category, "normal": normal},
        )


def generate_account_number() -> str:
    for _ in range(12):
        number = f"80{secrets.randbelow(100_000_000):08d}"
        if not BankAccount.objects.filter(account_number=number).exists():
            return number
    raise LedgerError("Could not generate an account number.")


def open_checking_account(*, user, currency: str) -> BankAccount:
    ensure_system_accounts(currency)
    limit = DEFAULT_TRANSACTION_LIMITS[currency]
    return BankAccount.objects.create(
        customer=user,
        account_type=ensure_account_type(),
        account_number=generate_account_number(),
        currency=currency,
        transaction_limit=limit,
        daily_limit=money(limit * 2),
    )


def quote_fee(code: str, currency: str, amount: Decimal) -> Decimal:
    schedule = FeeSchedule.objects.filter(code=code, currency=currency, active=True).first()
    if schedule is None:
        return money(0)
    total = schedule.flat_fee + (amount * schedule.percent_fee / Decimal("100"))
    return money(total)


def _lock_bank(account_id: int) -> BankAccount:
    return BankAccount.objects.select_for_update().get(pk=account_id)


def _lock_system(code: str, currency: str) -> SystemAccount:
    ensure_system_accounts(currency)
    return SystemAccount.objects.select_for_update().get(code=code, currency=currency)


def _assert_open(account: BankAccount) -> None:
    if account.status != BankAccount.Status.ACTIVE:
        raise LedgerError("This account is not available for transactions.")
    if account.currency not in CURRENCY_CODES:
        raise LedgerError("Unsupported currency.")


def _apply_system(system: SystemAccount, direction: str, amount: Decimal) -> None:
    increases = (system.normal == SystemAccount.Normal.DEBIT and direction == LedgerLine.Direction.DEBIT) or (
        system.normal == SystemAccount.Normal.CREDIT and direction == LedgerLine.Direction.CREDIT
    )
    system.balance = money(system.balance + amount if increases else system.balance - amount)
    system.save(update_fields=["balance", "updated_at"])


def _line(**kwargs) -> LedgerLine:
    return LedgerLine.objects.create(**kwargs)


def _enforce_limits(account: BankAccount, total: Decimal, timezone_name: str | None) -> None:
    if total > account.transaction_limit:
        raise LedgerError("Amount exceeds the transaction limit on this account.")
    from zoneinfo import ZoneInfo

    zone = ZoneInfo(timezone_name) if timezone_name else timezone.get_current_timezone()
    local_now = timezone.now().astimezone(zone)
    start = local_now.replace(hour=0, minute=0, second=0, microsecond=0)
    end = start + timedelta(days=1)
    spent = (
        Transaction.objects.filter(
            account=account,
            direction=Transaction.Direction.DEBIT,
            status__in=[Transaction.Status.PENDING, Transaction.Status.COMPLETED],
            created_at__gte=start,
            created_at__lt=end,
        ).aggregate(total=Sum(F("amount") + F("fee")))["total"]
        or Decimal("0")
    )
    if money(spent + total) > account.daily_limit:
        raise LedgerError("Amount exceeds the remaining daily limit on this account.")


@transaction.atomic
def credit_customer(*, account_id: int, amount, txn: Transaction, description: str, system_code: str) -> BankAccount:
    amount = money(amount)
    if amount <= 0:
        raise LedgerError("Amount must be positive.")
    account = _lock_bank(account_id)
    _assert_open(account)
    if account.currency != txn.currency:
        raise LedgerError("Currency mismatch.")
    system = _lock_system(system_code, account.currency)
    _line(
        transaction=txn,
        system_account=system,
        direction=LedgerLine.Direction.DEBIT,
        amount=amount,
        currency=account.currency,
        description=description,
    )
    _line(
        transaction=txn,
        bank_account=account,
        direction=LedgerLine.Direction.CREDIT,
        amount=amount,
        currency=account.currency,
        description=description,
    )
    _apply_system(system, LedgerLine.Direction.DEBIT, amount)
    account.ledger_balance = money(account.ledger_balance + amount)
    account.available_balance = money(account.available_balance + amount)
    account.save(update_fields=["ledger_balance", "available_balance", "updated_at"])
    return account


@transaction.atomic
def debit_customer(*, account_id: int, amount, txn: Transaction, description: str, system_code: str) -> BankAccount:
    amount = money(amount)
    account = _lock_bank(account_id)
    _assert_open(account)
    if account.available_balance < amount:
        raise InsufficientFunds("Insufficient available balance.")
    system = _lock_system(system_code, account.currency)
    _line(
        transaction=txn,
        bank_account=account,
        direction=LedgerLine.Direction.DEBIT,
        amount=amount,
        currency=account.currency,
        description=description,
    )
    _line(
        transaction=txn,
        system_account=system,
        direction=LedgerLine.Direction.CREDIT,
        amount=amount,
        currency=account.currency,
        description=description,
    )
    _apply_system(system, LedgerLine.Direction.CREDIT, amount)
    account.ledger_balance = money(account.ledger_balance - amount)
    account.available_balance = money(account.available_balance - amount)
    account.save(update_fields=["ledger_balance", "available_balance", "updated_at"])
    return account


@transaction.atomic
def move_internal(*, source_id: int, dest_id: int, amount, fee, txn: Transaction, description: str) -> None:
    amount = money(amount)
    fee = money(fee)
    if source_id == dest_id:
        raise LedgerError("Choose a different destination account.")
    locked = {
        item.pk: item
        for item in BankAccount.objects.select_for_update().filter(pk__in=[source_id, dest_id]).order_by("pk")
    }
    source = locked[source_id]
    dest = locked[dest_id]
    _assert_open(source)
    _assert_open(dest)
    if source.currency != dest.currency or source.currency != txn.currency:
        raise LedgerError("Both accounts must use the same currency. Conversion is not available.")
    total = money(amount + fee)
    if source.available_balance < total:
        raise InsufficientFunds("Insufficient available balance.")
    _line(
        transaction=txn,
        bank_account=source,
        direction=LedgerLine.Direction.DEBIT,
        amount=amount,
        currency=source.currency,
        description=description,
    )
    _line(
        transaction=txn,
        bank_account=dest,
        direction=LedgerLine.Direction.CREDIT,
        amount=amount,
        currency=dest.currency,
        description=description,
    )
    if fee > 0:
        fee_income = _lock_system("FEE_INCOME", source.currency)
        _line(
            transaction=txn,
            bank_account=source,
            direction=LedgerLine.Direction.DEBIT,
            amount=fee,
            currency=source.currency,
            description="Transfer fee",
        )
        _line(
            transaction=txn,
            system_account=fee_income,
            direction=LedgerLine.Direction.CREDIT,
            amount=fee,
            currency=source.currency,
            description="Transfer fee",
        )
        _apply_system(fee_income, LedgerLine.Direction.CREDIT, fee)
    source.ledger_balance = money(source.ledger_balance - total)
    source.available_balance = money(source.available_balance - total)
    dest.ledger_balance = money(dest.ledger_balance + amount)
    dest.available_balance = money(dest.available_balance + amount)
    source.save(update_fields=["ledger_balance", "available_balance", "updated_at"])
    dest.save(update_fields=["ledger_balance", "available_balance", "updated_at"])


@transaction.atomic
def place_hold(*, account_id: int, total) -> BankAccount:
    total = money(total)
    account = _lock_bank(account_id)
    _assert_open(account)
    if account.available_balance < total:
        raise InsufficientFunds("Insufficient available balance.")
    account.available_balance = money(account.available_balance - total)
    account.held_balance = money(account.held_balance + total)
    account.save(update_fields=["available_balance", "held_balance", "updated_at"])
    return account


@transaction.atomic
def release_hold(*, account_id: int, total) -> BankAccount:
    total = money(total)
    account = _lock_bank(account_id)
    if account.held_balance < total:
        raise LedgerError("Hold amount is no longer available to release.")
    account.held_balance = money(account.held_balance - total)
    account.available_balance = money(account.available_balance + total)
    account.save(update_fields=["available_balance", "held_balance", "updated_at"])
    return account


@transaction.atomic
def settle_hold(*, account_id: int, principal, fee, txn: Transaction, description: str, clearing_code: str) -> None:
    principal = money(principal)
    fee = money(fee)
    total = money(principal + fee)
    account = _lock_bank(account_id)
    if account.held_balance < total:
        raise LedgerError("The reserved amount is no longer available to settle.")
    clearing = _lock_system(clearing_code, account.currency)
    _line(
        transaction=txn,
        bank_account=account,
        direction=LedgerLine.Direction.DEBIT,
        amount=principal,
        currency=account.currency,
        description=description,
    )
    _line(
        transaction=txn,
        system_account=clearing,
        direction=LedgerLine.Direction.CREDIT,
        amount=principal,
        currency=account.currency,
        description=description,
    )
    _apply_system(clearing, LedgerLine.Direction.CREDIT, principal)
    if fee > 0:
        fee_income = _lock_system("FEE_INCOME", account.currency)
        _line(
            transaction=txn,
            bank_account=account,
            direction=LedgerLine.Direction.DEBIT,
            amount=fee,
            currency=account.currency,
            description="Transfer fee",
        )
        _line(
            transaction=txn,
            system_account=fee_income,
            direction=LedgerLine.Direction.CREDIT,
            amount=fee,
            currency=account.currency,
            description="Transfer fee",
        )
        _apply_system(fee_income, LedgerLine.Direction.CREDIT, fee)
    account.ledger_balance = money(account.ledger_balance - total)
    account.held_balance = money(account.held_balance - total)
    account.save(update_fields=["ledger_balance", "held_balance", "updated_at"])


def reconciled_balance(account: BankAccount):
    credits = (
        LedgerLine.objects.filter(bank_account=account, direction=LedgerLine.Direction.CREDIT).aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0")
    )
    debits = (
        LedgerLine.objects.filter(bank_account=account, direction=LedgerLine.Direction.DEBIT).aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0")
    )
    return money(credits - debits)


def transaction_is_balanced(txn: Transaction) -> bool:
    credits = (
        txn.ledger_lines.filter(direction=LedgerLine.Direction.CREDIT).aggregate(total=Sum("amount"))["total"]
        or Decimal("0")
    )
    debits = (
        txn.ledger_lines.filter(direction=LedgerLine.Direction.DEBIT).aggregate(total=Sum("amount"))["total"]
        or Decimal("0")
    )
    return money(credits) == money(debits)
