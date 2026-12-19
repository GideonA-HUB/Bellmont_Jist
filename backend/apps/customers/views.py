from datetime import date

from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.services import record_audit
from apps.core.constants import resolve_timezone
from apps.core.crypto import encrypt_text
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

IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
DOCUMENT_TYPES = IMAGE_TYPES | {"application/pdf"}


def file_url(file_field, request=None) -> str:
    if not file_field:
        return ""
    try:
        url = file_field.url
    except ValueError:
        return ""
    if request and url.startswith("/"):
        return request.build_absolute_uri(url)
    return url


def validate_upload(uploaded, *, field, allowed, max_bytes, label):
    if uploaded is None:
        raise ValidationError({field: f"Choose a {label} to upload."})
    content_type = getattr(uploaded, "content_type", "") or ""
    name = (getattr(uploaded, "name", "") or "").lower()
    extension_ok = name.endswith((".jpg", ".jpeg", ".png", ".webp")) or (
        "application/pdf" in allowed and name.endswith(".pdf")
    )
    if content_type not in allowed and not extension_ok:
        raise ValidationError({field: f"Upload a supported {label} file."})
    if uploaded.size > max_bytes:
        limit = max_bytes // (1024 * 1024)
        raise ValidationError({field: f"{label.capitalize()} must be {limit} MB or smaller."})
    return uploaded


def parse_optional_date(value, field):
    text = str(value or "").strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text)
    except ValueError as exc:
        raise ValidationError({field: "Enter a valid date."}) from exc


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile = user.profile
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
                "profile_image": file_url(profile.profile_image, request),
                "mfa_enabled": user.mfa_enabled,
                "pin_set": user.pin_set,
                "notify_transactions": profile.notify_transactions,
                "notify_security": profile.notify_security,
                "notify_announcements": profile.notify_announcements,
            }
        )

    def patch(self, request):
        user = request.user
        phone_changing = False
        if "phone" in request.data and request.data.get("phone"):
            from apps.accounts.serializers import normalize_phone

            phone_changing = normalize_phone(str(request.data.get("phone"))) != (user.phone or "")
        if phone_changing:
            password = request.data.get("password")
            if not password or not user.check_password(password):
                raise ValidationError({"password": "Enter your password to change your phone number."})
        changed = []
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
                    from apps.accounts.serializers import PHONE_RE, normalize_phone

                    phone = normalize_phone(str(value))
                    if phone != user.phone and not PHONE_RE.match(phone):
                        raise ValidationError({"phone": "Enter a phone number."})
                    if User.objects.exclude(pk=user.pk).filter(phone=phone).exists():
                        raise ValidationError({"phone": "That phone number is already in use."})
                    value = phone
                if getattr(user, field) != value:
                    changed.append(field)
                setattr(user, field, value)
        user.save()
        record_audit(
            actor=user,
            action="profile_updated",
            target=user,
            request=request,
            message="Customer profile updated",
            metadata={"fields": changed},
        )
        return self.get(request)


class SettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return ProfileView().get(request)

    def patch(self, request):
        profile = request.user.profile
        changed = []
        for field in ("notify_transactions", "notify_security", "notify_announcements"):
            if field in request.data:
                value = request.data.get(field)
                if isinstance(value, str):
                    value = value.lower() in {"1", "true", "on", "yes"}
                setattr(profile, field, bool(value))
                changed.append(field)
        profile.save()
        if "timezone" in request.data:
            try:
                resolve_timezone(request.data["timezone"])
            except DjangoValidationError as exc:
                raise ValidationError({"timezone": "Enter a valid IANA timezone."}) from exc
            request.user.timezone = request.data["timezone"]
            request.user.save(update_fields=["timezone"])
            changed.append("timezone")
        record_audit(
            actor=request.user,
            action="settings_updated",
            target=request.user,
            request=request,
            message="Customer settings updated",
            metadata={"fields": changed},
        )
        return ProfileView().get(request)


class ProfileImageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        uploaded = validate_upload(
            request.FILES.get("profile_image"),
            field="profile_image",
            allowed=IMAGE_TYPES,
            max_bytes=2 * 1024 * 1024,
            label="image",
        )
        request.user.profile.profile_image = uploaded
        request.user.profile.save(update_fields=["profile_image", "updated_at"])
        record_audit(
            actor=request.user,
            action="profile_image_uploaded",
            target=request.user.profile,
            request=request,
            message="Profile image uploaded",
        )
        return ProfileView().get(request)


class KycSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        records = request.user.profile.kyc_records.all()
        return Response(
            {
                "kyc_status": request.user.profile.kyc_status,
                "records": [
                    {
                        "id": item.id,
                        "legal_full_name": item.legal_full_name,
                        "date_of_birth": item.date_of_birth.isoformat() if item.date_of_birth else "",
                        "nationality": item.nationality,
                        "occupation": item.occupation,
                        "residential_address": item.residential_address,
                        "issuing_country": item.issuing_country,
                        "expiry_date": item.expiry_date.isoformat() if item.expiry_date else "",
                        "document_type": item.document_type,
                        "status": item.status,
                        "reviewer_notes": item.reviewer_notes,
                        "document_url": file_url(item.document_image, request),
                        "document_back_url": file_url(item.document_back, request),
                        "proof_of_address_url": file_url(item.proof_of_address, request),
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
        validate_upload(image, field="document_image", allowed=DOCUMENT_TYPES, max_bytes=4 * 1024 * 1024, label="document")
        back = request.FILES.get("document_back")
        proof = request.FILES.get("proof_of_address")
        if back:
            validate_upload(back, field="document_back", allowed=DOCUMENT_TYPES, max_bytes=4 * 1024 * 1024, label="document")
        if proof:
            validate_upload(proof, field="proof_of_address", allowed=DOCUMENT_TYPES, max_bytes=4 * 1024 * 1024, label="document")
        record = KYCRecord.objects.create(
            profile=request.user.profile,
            legal_full_name=str(request.data.get("legal_full_name") or "").strip(),
            date_of_birth=parse_optional_date(request.data.get("date_of_birth"), "date_of_birth"),
            nationality=str(request.data.get("nationality") or "").strip(),
            occupation=str(request.data.get("occupation") or "").strip(),
            residential_address=str(request.data.get("residential_address") or "").strip(),
            issuing_country=str(request.data.get("issuing_country") or "").strip(),
            expiry_date=parse_optional_date(request.data.get("expiry_date"), "expiry_date"),
            document_type=document_type,
            document_number=encrypt_text(number),
            document_image=image,
            document_back=back or "",
            proof_of_address=proof or "",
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
        record_audit(
            actor=request.user,
            action="kyc_submitted",
            target=record,
            request=request,
            message="Identity documents submitted",
            metadata={"document_type": document_type, "record_id": record.id},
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
