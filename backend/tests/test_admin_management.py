from decimal import Decimal

import pytest
from django.urls import reverse

from apps.accounts.models import User
from apps.banking.models import BankAccount, LedgerLine, SystemAccount, Transaction
from apps.banking.services import open_checking_account
from apps.deposits.models import Deposit


@pytest.fixture
def admin_client(client):
    admin = User.objects.create_superuser(email="owner@bellmonttrust.example", password="Harbor!2026Admin")
    client.force_login(admin)
    return client


@pytest.fixture
def customer(db):
    return User.objects.create_user(email="customer@example.com", password="Cedar!2026Visual", first_name="Test", last_name="Customer")


def test_add_links_are_available_for_operational_models(admin_client):
    for name in ("deposits_deposit", "banking_bankaccount", "banking_accounttype", "cards_issuedcard", "sitecontent_contactmessage"):
        app, model = name.split("_", 1)
        response = admin_client.get(reverse(f"admin:{name}_add"))
        assert response.status_code == 200, name


def test_ledger_and_audit_stay_read_only(admin_client):
    for name in ("banking_transaction", "banking_ledgerline", "banking_systemaccount", "audit_auditlog"):
        response = admin_client.get(reverse(f"admin:{name}_add"))
        assert response.status_code == 403, name


def test_admin_opens_account_with_zero_balance(admin_client, customer):
    from apps.banking.models import AccountType

    account_type = AccountType.objects.first()
    response = admin_client.post(
        reverse("admin:banking_bankaccount_add"),
        {
            "customer": customer.pk,
            "account_type": account_type.pk,
            "currency": "USD",
            "status": "active",
            "transaction_limit": "5000.00",
            "daily_limit": "10000.00",
        },
    )
    assert response.status_code == 302
    account = BankAccount.objects.get(customer=customer)
    assert account.account_number.startswith("80") and len(account.account_number) == 10
    assert account.ledger_balance == 0 and account.available_balance == 0


def test_staff_deposit_is_pending_until_verified(admin_client, customer):
    account = open_checking_account(user=customer, currency="USD")
    response = admin_client.post(
        reverse("admin:deposits_deposit_add"),
        {
            "customer": customer.pk,
            "account": account.pk,
            "method": "bank_transfer",
            "amount": "250.00",
            "currency": "USD",
            "provider_reference": "",
            "instructions": "Recorded by staff",
        },
    )
    assert response.status_code == 302
    deposit = Deposit.objects.get(customer=customer)
    assert deposit.status == Deposit.Status.PENDING
    assert deposit.reference.startswith("DEP")
    account.refresh_from_db()
    assert account.available_balance == 0

    response = admin_client.post(
        reverse("admin:deposits_deposit_changelist"),
        {"action": "verify_selected", "_selected_action": [deposit.pk]},
    )
    assert response.status_code == 302
    account.refresh_from_db()
    deposit.refresh_from_db()
    assert deposit.status == Deposit.Status.VERIFIED
    assert account.available_balance == Decimal("250.00")
    assert Transaction.objects.filter(reference=deposit.reference).exists()
    assert LedgerLine.objects.filter(transaction=deposit.transaction).count() == 2
    assert SystemAccount.objects.filter(code="CASH_CLEARING").exists()


def test_deposit_form_rejects_mismatched_account(admin_client, customer):
    other = User.objects.create_user(email="other@example.com", password="Cedar!2026Visual")
    account = open_checking_account(user=other, currency="USD")
    response = admin_client.post(
        reverse("admin:deposits_deposit_add"),
        {
            "customer": customer.pk,
            "account": account.pk,
            "method": "bank_transfer",
            "amount": "10.00",
            "currency": "USD",
            "instructions": "x",
        },
    )
    assert response.status_code == 200
    assert not Deposit.objects.exists()


def test_verified_deposit_cannot_be_deleted(admin_client, customer):
    account = open_checking_account(user=customer, currency="USD")
    deposit = Deposit.objects.create(
        customer=customer, account=account, method="bank_transfer", amount=Decimal("5.00"),
        currency="USD", reference="DEP-TEST", instructions="x", status=Deposit.Status.VERIFIED,
    )
    response = admin_client.post(reverse("admin:deposits_deposit_delete", args=[deposit.pk]), {"post": "yes"})
    assert response.status_code == 403
    assert Deposit.objects.filter(pk=deposit.pk).exists()


def test_staff_deposit_can_credit_immediately(admin_client, customer):
    account = open_checking_account(user=customer, currency="USD")
    response = admin_client.post(
        reverse("admin:deposits_deposit_add"),
        {
            "customer": customer.pk,
            "account": account.pk,
            "method": "bank_transfer",
            "amount": "1200.50",
            "currency": "USD",
            "provider_reference": "",
            "instructions": "Recorded by staff",
            "credit_now": "on",
        },
    )
    assert response.status_code == 302
    deposit = Deposit.objects.get(customer=customer)
    account.refresh_from_db()
    assert deposit.status == Deposit.Status.VERIFIED
    assert account.available_balance == Decimal("1200.50")
    assert Transaction.objects.filter(customer=customer, type="deposit", status="completed").count() == 1


def test_changing_kyc_status_in_admin_updates_the_profile(admin_client, customer):
    from django.core.files.base import ContentFile

    from apps.customers.models import CustomerProfile, KYCRecord

    profile = customer.profile
    profile.kyc_status = CustomerProfile.KycStatus.PENDING
    profile.save()
    record = KYCRecord.objects.create(
        profile=profile, legal_full_name="Test Customer", document_type="passport", document_number="x",
    )
    record.document_image.save("id.pdf", ContentFile(b"%PDF-1.4"))
    response = admin_client.post(
        reverse("admin:customers_kycrecord_change", args=[record.pk]),
        {
            "profile": profile.pk, "legal_full_name": "Test Customer", "date_of_birth": "", "nationality": "",
            "occupation": "", "residential_address": "", "issuing_country": "", "expiry_date": "",
            "document_type": "passport", "status": "verified", "reviewer_notes": "",
        },
    )
    assert response.status_code == 302, response.content[:500]
    profile.refresh_from_db()
    record.refresh_from_db()
    assert record.status == "verified"
    assert profile.kyc_status == CustomerProfile.KycStatus.VERIFIED
    assert record.reviewed_by is not None
