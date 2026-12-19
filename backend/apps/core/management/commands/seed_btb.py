from decimal import Decimal

from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand

from apps.banking.models import FeeSchedule
from apps.banking.services import ensure_account_type, ensure_system_accounts
from apps.core.constants import CURRENCY_CODES
from apps.sitecontent.models import FAQ, ContactDetail, ContentBlock

ROLES = {
    "Super Administrator": None,
    "Banking Administrator": [
        "view_bankaccount",
        "change_bankaccount",
        "view_transaction",
        "view_deposit",
        "verify_deposit",
        "reject_deposit",
        "view_localtransfer",
        "change_localtransfer",
        "view_internationaltransfer",
        "change_internationaltransfer",
        "view_loanapplication",
        "change_loanapplication",
        "view_cardapplication",
        "change_cardapplication",
        "view_issuedcard",
        "change_issuedcard",
    ],
    "Transaction Officer": [
        "view_transaction",
        "view_deposit",
        "verify_deposit",
        "reject_deposit",
        "view_localtransfer",
        "change_localtransfer",
        "view_internationaltransfer",
        "change_internationaltransfer",
    ],
    "Customer Support Officer": [
        "view_supportticket",
        "change_supportticket",
        "add_supportmessage",
        "view_notification",
        "add_notification",
        "view_customerprofile",
    ],
    "Compliance Officer": [
        "view_kycrecord",
        "change_kycrecord",
        "view_customerprofile",
        "change_customerprofile",
        "view_auditlog",
        "view_user",
    ],
    "Content Manager": [
        "view_siteasset",
        "add_siteasset",
        "change_siteasset",
        "delete_siteasset",
        "view_contentblock",
        "add_contentblock",
        "change_contentblock",
        "view_faq",
        "add_faq",
        "change_faq",
        "view_contactdetail",
        "change_contactdetail",
        "view_contactmessage",
    ],
}

FEES = {
    "USD": {"local_transfer": Decimal("0.50"), "international_transfer": Decimal("15.00")},
    "EUR": {"local_transfer": Decimal("0.50"), "international_transfer": Decimal("15.00")},
    "GBP": {"local_transfer": Decimal("0.40"), "international_transfer": Decimal("12.00")},
    "NGN": {"local_transfer": Decimal("25.00"), "international_transfer": Decimal("5000.00")},
    "CAD": {"local_transfer": Decimal("0.50"), "international_transfer": Decimal("15.00")},
    "AUD": {"local_transfer": Decimal("0.50"), "international_transfer": Decimal("15.00")},
}


class Command(BaseCommand):
    help = "Seed Bellmont Trust Bank reference data, fees, roles, and public content."

    def handle(self, *args, **options):
        ensure_account_type()
        for currency in CURRENCY_CODES:
            ensure_system_accounts(currency)
            for code, amount in FEES[currency].items():
                FeeSchedule.objects.get_or_create(
                    code=code,
                    currency=currency,
                    defaults={"name": code.replace("_", " ").title(), "flat_fee": amount},
                )

        for name, codes in ROLES.items():
            group, _created = Group.objects.get_or_create(name=name)
            if codes is None:
                group.permissions.set(Permission.objects.all())
            else:
                group.permissions.set(Permission.objects.filter(codename__in=codes))

        ContentBlock.objects.update_or_create(
            slug="about",
            defaults={
                "title": "A bank built for the way you live",
                "subtitle": "Bellmont Trust Bank",
                "body": "Bellmont Trust Bank is a digital banking platform designed around clarity, security, and everyday control. This deployment operates as a sandbox while licensed banking and payment integrations are configured.",
            },
        )
        faqs = [
            ("Is this a live bank?", "This environment is a sandbox. Balances start at zero and deposits are credited only after an authorized verification."),
            ("How do I open an account?", "Register with your personal details, verify your email, and submit identity documents for review."),
            ("When can I transfer money?", "Transfers require a verified email, approved identity checks, and your transaction PIN."),
            ("How is my local time shown?", "The dashboard reads your browser timezone and updates the clock every second."),
        ]
        for index, (question, answer) in enumerate(faqs):
            FAQ.objects.update_or_create(question=question, defaults={"answer": answer, "position": index, "is_published": True})
        ContactDetail.objects.get_or_create(
            email="support@bellmonttrust.example",
            defaults={
                "phone": "+1 202 555 0148",
                "address": "100 Harbour Square, Suite 800",
                "hours": "Monday to Friday, 08:00–18:00 local time",
            },
        )
        self.stdout.write(self.style.SUCCESS("Bellmont Trust Bank reference data is ready."))
