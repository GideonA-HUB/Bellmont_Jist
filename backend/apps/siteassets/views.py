from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from apps.siteassets.models import SiteAsset
from apps.sitecontent.models import FAQ, ContactDetail, ContactMessage, ContentBlock


class SiteAssetView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        assets = {}
        latest = None
        for asset in SiteAsset.objects.all():
            url = asset.image.url if asset.image else ""
            if url.startswith("/"):
                url = request.build_absolute_uri(url)
            assets[asset.key] = {"url": url, "alt": asset.alt_text}
            latest = asset.updated_at if latest is None or asset.updated_at > latest else latest
        response = Response(
            {
                "assets": assets,
                "updated_at": latest.isoformat() if latest else None,
            }
        )
        response["Cache-Control"] = "public, max-age=30"
        return response


class ContentView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        blocks = ContentBlock.objects.filter(is_published=True)
        faqs = FAQ.objects.filter(is_published=True)
        contact = ContactDetail.objects.order_by("id").first()
        return Response(
            {
                "blocks": {
                    block.slug: {"title": block.title, "subtitle": block.subtitle, "body": block.body}
                    for block in blocks
                },
                "faqs": [{"question": item.question, "answer": item.answer} for item in faqs],
                "contact": None
                if contact is None
                else {
                    "email": contact.email,
                    "phone": contact.phone,
                    "address": contact.address,
                    "hours": contact.hours,
                },
            }
        )


class ContactThrottle(AnonRateThrottle):
    scope = "contact"


class ContactCreateView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ContactThrottle]

    def post(self, request):
        required = ["name", "email", "subject", "message"]
        missing = {field: ["This field is required."] for field in required if not str(request.data.get(field) or "").strip()}
        if missing:
            return Response({"detail": "Please correct the highlighted fields.", "errors": missing}, status=400)
        ContactMessage.objects.create(
            name=str(request.data["name"])[:120],
            email=str(request.data["email"])[:254],
            phone=str(request.data.get("phone") or "")[:24],
            subject=str(request.data["subject"])[:160],
            message=str(request.data["message"])[:4000],
        )
        return Response({"detail": "Thank you. Support will reply using the contact details you provided."}, status=201)
