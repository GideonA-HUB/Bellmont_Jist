import pytest
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.banking.services import reconciled_balance, transaction_is_balanced
from apps.customers.models import KYCRecord
from apps.customers.views import review_kyc
from apps.deposits.models import Deposit

PASSWORD = "Harbor!2026"


@pytest.fixture
def api():
    return APIClient()


def register_payload(**overrides):
    data = {
        "first_name": "Amara",
        "last_name": "Cole",
        "email": "amara@example.com",
        "phone": "+12025550111",
        "date_of_birth": "1994-04-12",
        "country": "United States",
        "address_line1": "100 Harbour Square",
        "city": "Washington",
        "state": "DC",
        "postal_code": "20001",
        "password": PASSWORD,
        "password_confirm": PASSWORD,
        "transaction_pin": "2580",
        "terms_accepted": True,
        "currency": "USD",
        "timezone": "America/New_York",
    }
    data.update(overrides)
    return data


def register(api, **overrides):
    response = api.post("/api/v1/auth/register/", register_payload(**overrides), format="json")
    return response


def verify_latest():
    assert mail.outbox
    body = mail.outbox[-1].body
    token = body.split("token=")[1].split()[0]
    return token


def activate(user, email=None):
    user = User.objects.get(email=email or user)
    user.email_verified = True
    user.save(update_fields=["email_verified"])
    image = SimpleUploadedFile("id.png", b"kyc", content_type="image/png")
    record = KYCRecord.objects.create(
        profile=user.profile,
        document_type=KYCRecord.DocumentType.PASSPORT,
        document_number="enc",
        document_image=image,
    )
    review_kyc(record, None, approve=True)
    return user


def login(api, email="amara@example.com"):
    response = api.post("/api/v1/auth/login/", {"email": email, "password": PASSWORD}, format="json")
    assert response.status_code == 200, response.data
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
    accepted = api.post("/api/v1/auth/accept-terms/", {"version": "2026-12-19"}, format="json")
    assert accepted.status_code == 200, accepted.data
    return response


@pytest.mark.django_db
def test_register_login_and_protected_dashboard(api):
    created = register(api)
    assert created.status_code == 201
    user = User.objects.get(email="amara@example.com")
    assert user.bank_accounts.count() == 1
    assert user.bank_accounts.first().available_balance == 0
    blocked = api.get("/api/v1/accounts/summary/")
    assert blocked.status_code == 401

    duplicate = register(api)
    assert duplicate.status_code == 400

    token = verify_latest()
    verified = api.post("/api/v1/auth/verify-email/", {"token": token}, format="json")
    assert verified.status_code == 200

    bad = api.post("/api/v1/auth/login/", {"email": "amara@example.com", "password": "wrong-password"}, format="json")
    assert bad.status_code == 401

    signed_in = api.post("/api/v1/auth/login/", {"email": "amara@example.com", "password": PASSWORD}, format="json")
    assert signed_in.status_code == 200
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {signed_in.data['access']}")
    blocked_terms = api.get("/api/v1/accounts/summary/")
    assert blocked_terms.status_code == 403
    accepted = api.post("/api/v1/auth/accept-terms/", {"version": "2026-12-19"}, format="json")
    assert accepted.status_code == 200
    summary = api.get("/api/v1/accounts/summary/")
    assert summary.status_code == 200
    assert summary.data["available_balance"] == "0.00"
    assert summary.data["monthly_income"] == "0.00"
    assert summary.data["sandbox"] is True

    logout = api.post("/api/v1/auth/logout/", {}, format="json")
    assert logout.status_code == 200


@pytest.mark.django_db
def test_register_phone_format(api):
    letters = register(api, phone="call-me")
    assert letters.status_code == 400
    assert "phone" in letters.data["errors"]
    short = register(api, email="shortphone@example.com", phone="+123678907")
    assert short.status_code == 201, short.data
    international = register(api, email="intl@example.com", phone="+2348011111199")
    assert international.status_code == 201, international.data
    spaced = register(api, email="spaced@example.com", phone="+1 (202) 555-0199")
    assert spaced.status_code == 201, spaced.data
    local = register(api, email="local@example.com", phone="(202) 555-0188")
    assert local.status_code == 201, local.data
    ngn = register(api, email="ngn@example.com", phone="+12025550177", currency="NGN")
    assert ngn.status_code == 400
    assert "currency" in ngn.data["errors"]


@pytest.mark.django_db
def test_password_reset_and_weak_password(api):
    weak = register(api, password="short", password_confirm="short")
    assert weak.status_code == 400
    register(api)
    forgot = api.post("/api/v1/auth/forgot-password/", {"email": "amara@example.com"}, format="json")
    assert forgot.status_code == 200
    token = verify_latest()
    reset = api.post(
        "/api/v1/auth/reset-password/",
        {"token": token, "password": "Cedar!2026x", "password_confirm": "Cedar!2026x"},
        format="json",
    )
    assert reset.status_code == 200
    failed = api.post("/api/v1/auth/login/", {"email": "amara@example.com", "password": PASSWORD}, format="json")
    assert failed.status_code == 401
    ok = api.post("/api/v1/auth/login/", {"email": "amara@example.com", "password": "Cedar!2026x"}, format="json")
    assert ok.status_code == 200


@pytest.mark.django_db
def test_deposit_does_not_credit_until_verified(api):
    register(api, email="leo@example.com", phone="+12025550122")
    activate("leo@example.com")
    login(api, "leo@example.com")
    created = api.post("/api/v1/deposits/", {"amount": "250.00", "method": "bank_transfer"}, format="json")
    assert created.status_code == 201
    summary = api.get("/api/v1/accounts/summary/")
    assert summary.data["available_balance"] == "0.00"
    deposit = Deposit.objects.get(reference=created.data["reference"])
    from apps.deposits.services import verify_deposit

    verify_deposit(deposit, User.objects.get(email="leo@example.com"))
    summary = api.get("/api/v1/accounts/summary/")
    assert summary.data["available_balance"] == "250.00"
    account = User.objects.get(email="leo@example.com").bank_accounts.first()
    assert reconciled_balance(account) == account.ledger_balance
    assert transaction_is_balanced(deposit.transaction)


@pytest.mark.django_db
def test_internal_transfer_and_idempotency(api):
    register(api, email="sender@example.com", phone="+12025550133", first_name="Sender", last_name="One")
    register(
        api,
        email="receiver@example.com",
        phone="+12025550144",
        first_name="Receiver",
        last_name="Two",
    )
    sender = activate("sender@example.com")
    activate("receiver@example.com")
    login(api, "sender@example.com")
    api.post("/api/v1/deposits/", {"amount": "400.00", "method": "bank_transfer"}, format="json")
    deposit = Deposit.objects.get(customer=sender)
    from apps.deposits.services import verify_deposit

    verify_deposit(deposit, sender)
    receiver_account = User.objects.get(email="receiver@example.com").bank_accounts.first()
    payload = {
        "beneficiary_name": "Receiver Two",
        "bank_code": "BTB",
        "account_number": receiver_account.account_number,
        "amount": "100.00",
        "currency": "USD",
        "description": "Rent share",
        "pin": "2580",
    }
    first = api.post("/api/v1/transfers/local/", payload, format="json", HTTP_IDEMPOTENCY_KEY="xfer-1")
    assert first.status_code == 201, first.data
    second = api.post("/api/v1/transfers/local/", payload, format="json", HTTP_IDEMPOTENCY_KEY="xfer-1")
    assert second.status_code == 201
    assert second.data["reference"] == first.data["reference"]
    summary = api.get("/api/v1/accounts/summary/")
    assert summary.data["available_balance"] == "299.50"
    receiver_account.refresh_from_db()
    assert str(receiver_account.available_balance) == "100.00"
    assert reconciled_balance(sender.bank_accounts.first()) == sender.bank_accounts.first().ledger_balance


@pytest.mark.django_db
def test_insufficient_balance_and_unverified_email_block_transfer(api):
    register(api, email="empty@example.com", phone="+12025550155")
    login(api, "empty@example.com")
    blocked = api.post(
        "/api/v1/transfers/local/",
        {
            "beneficiary_name": "Anyone",
            "bank_code": "SBX-NORTH",
            "account_number": "123456",
            "amount": "10.00",
            "pin": "2580",
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="no-email",
    )
    assert blocked.status_code == 403
    activate("empty@example.com")
    login(api, "empty@example.com")
    response = api.post(
        "/api/v1/transfers/local/",
        {
            "beneficiary_name": "Anyone",
            "bank_code": "SBX-NORTH",
            "account_number": "123456",
            "amount": "10.00",
            "pin": "2580",
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY="no-funds",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_site_assets_and_health(api):
    health = api.get("/api/v1/health/")
    assert health.status_code == 200
    assert health.data["sandbox"] is True
    assets = api.get("/api/v1/site-assets/")
    assert assets.status_code == 200
    assert "assets" in assets.data
    schema = api.get("/api/schema/")
    assert schema.status_code == 200


@pytest.mark.django_db
def test_loan_card_support_and_notifications(api):
    register(api, email="nina@example.com", phone="+12025550166")
    activate("nina@example.com")
    login(api, "nina@example.com")
    loan = api.post(
        "/api/v1/loans/",
        {"loan_type": "personal", "amount": "1000.00", "term_months": 12, "purpose": "Home office equipment"},
        format="json",
    )
    assert loan.status_code == 201
    assert loan.data["status"] == "pending"
    card = api.post("/api/v1/cards/apply/", {"card_type": "virtual", "name_on_card": "NINA COLE"}, format="json")
    assert card.status_code == 201
    ticket = api.post(
        "/api/v1/support/tickets/",
        {"category": "account", "subject": "Statement question", "body": "Please help me understand my statement."},
        format="json",
    )
    assert ticket.status_code == 201
    notes = api.get("/api/v1/notifications/")
    assert notes.status_code == 200
    assert notes.data["unread_count"] >= 1
