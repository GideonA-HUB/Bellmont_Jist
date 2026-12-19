from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.banking.views import primary_account
from apps.cards.models import CardApplication, IssuedCard
from apps.core.permissions import IsEmailVerified


def serialize_application(item: CardApplication) -> dict:
    return {
        "id": item.id,
        "card_type": item.card_type,
        "name_on_card": item.name_on_card,
        "status": item.status,
        "decision_notes": item.decision_notes,
        "account_number": item.account.account_number,
        "created_at": item.created_at.isoformat(),
    }


def serialize_card(item: IssuedCard) -> dict:
    return {
        "id": item.id,
        "card_type": item.card_type,
        "status": item.status,
        "last4": item.last4 or None,
        "issuer_configured": bool(item.issuer_reference),
        "account_number": item.account.account_number,
        "created_at": item.created_at.isoformat(),
        "notice": (
            "No card issuer is configured. This record is a sandbox application result, not a live issued card."
            if not item.issuer_reference
            else "Issuer reference recorded. PAN, CVV, and PIN are not stored."
        ),
    }


class CardListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cards = IssuedCard.objects.filter(customer=request.user).select_related("account")
        applications = CardApplication.objects.filter(customer=request.user).select_related("account")
        return Response(
            {
                "cards": [serialize_card(item) for item in cards],
                "applications": [serialize_application(item) for item in applications],
            }
        )


class CardApplyView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    def post(self, request):
        account = primary_account(request.user)
        if request.data.get("account_id"):
            from apps.banking.models import BankAccount

            account = BankAccount.objects.filter(customer=request.user, pk=request.data.get("account_id")).first()
        if account is None:
            raise ValidationError({"account_id": "Account not found."})
        card_type = request.data.get("card_type")
        if card_type not in CardApplication.CardType.values:
            raise ValidationError({"card_type": "Choose virtual or physical."})
        name = str(request.data.get("name_on_card") or request.user.full_name).strip().upper()[:26]
        if not name:
            raise ValidationError({"name_on_card": "Enter the name to print on the card."})
        application = CardApplication.objects.create(
            customer=request.user,
            account=account,
            card_type=card_type,
            name_on_card=name,
        )
        return Response(serialize_application(application), status=201)


class CardActionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk, action):
        card = IssuedCard.objects.filter(customer=request.user, pk=pk).first()
        if card is None:
            return Response({"detail": "Card not found.", "errors": {}}, status=404)
        if card.status == IssuedCard.Status.PENDING_ISSUER:
            return Response(
                {"detail": "Card controls are unavailable until a card issuer is configured and the card is activated.", "errors": {}},
                status=409,
            )
        if card.status == IssuedCard.Status.BLOCKED and action != "replace":
            return Response({"detail": "This card is blocked.", "errors": {}}, status=409)
        if action == "freeze":
            card.status = IssuedCard.Status.FROZEN
        elif action == "unfreeze":
            if card.status != IssuedCard.Status.FROZEN:
                return Response({"detail": "Only a frozen card can be unfrozen.", "errors": {}}, status=409)
            card.status = IssuedCard.Status.ACTIVE
        elif action == "block":
            card.status = IssuedCard.Status.BLOCKED
        elif action == "replace":
            CardApplication.objects.create(
                customer=request.user,
                account=card.account,
                card_type=card.card_type,
                name_on_card=card.application.name_on_card,
            )
            return Response({"detail": "Replacement request submitted for review."})
        else:
            return Response({"detail": "Unknown card action.", "errors": {}}, status=400)
        card.save(update_fields=["status", "updated_at"])
        return Response(serialize_card(card))
