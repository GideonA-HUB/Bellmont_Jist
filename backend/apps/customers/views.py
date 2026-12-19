
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.constants import resolve_timezone
from apps.core.crypto import encrypt_text
from apps.core.permissions import IsEmailVerified
from apps.customers.models import KYCRecord
from apps.notifications.models import Notification
from apps.notifications.services import notify

PROFILE_FIELDS = [
    "first_name",
    "middle_name",
    "last_name",
    "phone",
    "country",
    "address_line1",
    "address_line2",
    "city",
    "state",
    "postal_code",
    "timezone",
]


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile = user.profile
        image = ""
        if profile.profile_image:
            image = profile.profile_image.url
            if image.startswith("/"):
                image = request.build_absolute_uri(image)
        return Response(
            {
                "email": user.email,
                "first_name": user.first_name,
                "middle_name": user.middle_name,
                "last_name": user.last_name,
                "phone": user.phone,
                "date_of_birth": user.date_of_birth.isoformat() if user.date_of_birth else None,
                "country": user.country,
                "address_line1": user.address_line1,
                "address_line2": user.address_line2,
                "city": user.city,
                "state": user.state,
                "postal_code": user.postal_code,
                "timezone": user.timezone,
                "email_verified": user.email_verified,
                "customer_number": profile.customer_number,
                "kyc_status": profile.kyc_status,
                "profile_image": image,
                "mfa_enabled": user.mfa_enabled,
                "pin_set": user.pin_set,
                "notify_transactions": profile.notify_transactions,
                "notify_security": profile.notify_security,
                "notify_announcements": profile.notify_announcements,
            }
        )

    def patch(self, request):
        user = request.user
        sensitive = {"phone"}
        if sensitive.intersection(request.data.keys()):
            password = request.data.get("password")
            if not password or not user.check_password(password):
                raise ValidationError({"password": "Enter your password to change your phone number."})
        for field in PROFILE_FIELDS:
            if field in request.data:
                value = request.data.get(field)
                if field == "timezone" and value:
                    try:
                        resolve_timezone(value)
                    except DjangoValidationError as exc:
                        raise ValidationError({"timezone": "Enter a valid IANA timezone."}) from exc
                if field == "phone" and value:
                    from apps.accounts.models import User
                    from apps.accounts.serializers import PHONE_EXAMPLE, PHONE_RE, normalize_phone

                    phone = normalize_phone(str(value))
                    if phone != user.phone and not PHONE_RE.match(phone):
                        raise ValidationError({"phone": f"Enter a US phone number, for example {PHONE_EXAMPLE}."})
                    if User.objects.exclude(pk=user.pk).filter(phone=phone).exists():
                        raise ValidationError({"phone": "That phone number is already in use."})
                    value = phone
                setattr(user, field, value)
        user.save()
        return self.get(request)


class SettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return ProfileView().get(request)

    def patch(self, request):
        profile = request.user.profile
        for field in ("notify_transactions", "notify_security", "notify_announcements"):
            if field in request.data:
                setattr(profile, field, bool(request.data.get(field)))
        profile.save()
        if "timezone" in request.data:
            try:
                resolve_timezone(request.data["timezone"])
            except DjangoValidationError as exc:
                raise ValidationError({"timezone": "Enter a valid IANA timezone."}) from exc
            request.user.timezone = request.data["timezone"]
            request.user.save(update_fields=["timezone"])
        return ProfileView().get(request)


class ProfileImageView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    def post(self, request):
        uploaded = request.FILES.get("profile_image")
        if uploaded is None:
            raise ValidationError({"profile_image": "Choose an image to upload."})
        if uploaded.size > 2 * 1024 * 1024:
            raise ValidationError({"profile_image": "Image must be 2 MB or smaller."})
        request.user.profile.profile_image = uploaded
        request.user.profile.save(update_fields=["profile_image", "updated_at"])
        return ProfileView().get(request)


class KycSubmitView(APIView):
    permission_classes = [IsAuthenticated, IsEmailVerified]

    def get(self, request):
        records = request.user.profile.kyc_records.all()
        return Response(
            {
                "kyc_status": request.user.profile.kyc_status,
                "records": [
                    {
                        "id": item.id,
                        "document_type": item.document_type,
                        "status": item.status,
                        "reviewer_notes": item.reviewer_notes,
                        "created_at": item.created_at.isoformat(),
                    }
                    for item in records
                ],
            }
        )

    def post(self, request):
        document_type = request.data.get("document_type")
        number = str(request.data.get("document_number") or "").strip()
        image = request.FILES.get("document_image")
        if document_type not in KYCRecord.DocumentType.values:
            raise ValidationError({"document_type": "Choose a document type."})
        if not number or image is None:
            raise ValidationError({"detail": "Document number and image are required."})
        if image.size > 4 * 1024 * 1024:
            raise ValidationError({"document_image": "Document image must be 4 MB or smaller."})
        record = KYCRecord.objects.create(
            profile=request.user.profile,
            document_type=document_type,
            document_number=encrypt_text(number),
            document_image=image,
        )
        profile = request.user.profile
        if profile.kyc_status != profile.KycStatus.VERIFIED:
            profile.kyc_status = profile.KycStatus.PENDING
            profile.save(update_fields=["kyc_status", "updated_at"])
        notify(
            request.user,
            title="Identity documents submitted",
            body="Your KYC documents are pending review.",
            category=Notification.Category.ACCOUNT,
        )
        return Response({"id": record.id, "status": record.status, "kyc_status": profile.kyc_status}, status=201)


def review_kyc(record: KYCRecord, actor, *, approve: bool, notes: str = "") -> KYCRecord:
    record.status = KYCRecord.Status.VERIFIED if approve else KYCRecord.Status.REJECTED
    record.reviewer_notes = notes
    record.reviewed_by = actor
    record.reviewed_at = timezone.now()
    record.save()
    profile = record.profile
    profile.kyc_status = profile.KycStatus.VERIFIED if approve else profile.KycStatus.REJECTED
    profile.save(update_fields=["kyc_status", "updated_at"])
    notify(
        profile.user,
        title="Identity verification approved" if approve else "Identity verification needs attention",
        body=notes or ("Your identity has been verified." if approve else "Your identity documents were not approved."),
        category=Notification.Category.ACCOUNT,
    )
    return record
