import re
from datetime import date

from django.contrib.auth import authenticate, password_validation
from django.contrib.auth.hashers import check_password, make_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import User
from apps.core.constants import CURRENCY_CODES, resolve_timezone
from apps.core.crypto import decrypt_text, encrypt_text
from apps.customers.models import CustomerProfile

PHONE_RE = re.compile(r"^\+?\d{7,15}$")
PHONE_EXAMPLE = "+1 (202) 555-0123"


def normalize_phone(value: str) -> str:
    trimmed = value.strip()
    digits = re.sub(r"\D", "", trimmed)
    if not trimmed.startswith("+") and len(digits) == 10:
        return f"+1{digits}"
    if not trimmed.startswith("+") and len(digits) == 11 and digits.startswith("1"):
        return f"+{digits}"
    return f"+{digits}" if trimmed.startswith("+") else digits


def require_adult(value: date) -> None:
    today = timezone.now().date()
    years = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
    if years < 18:
        raise serializers.ValidationError("You must be at least 18 years old to open an account.")


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=80)
    middle_name = serializers.CharField(max_length=80, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=80)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=24)
    date_of_birth = serializers.DateField()
    country = serializers.CharField(max_length=80)
    address_line1 = serializers.CharField(max_length=180)
    address_line2 = serializers.CharField(max_length=180, required=False, allow_blank=True)
    city = serializers.CharField(max_length=80)
    state = serializers.CharField(max_length=80, required=False, allow_blank=True)
    postal_code = serializers.CharField(max_length=24, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)
    transaction_pin = serializers.CharField(write_only=True, min_length=4, max_length=4)
    terms_accepted = serializers.BooleanField()
    currency = serializers.ChoiceField(choices=sorted(CURRENCY_CODES), default="USD")
    timezone = serializers.CharField(max_length=64, required=False, allow_blank=True)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_phone(self, value):
        phone = normalize_phone(value)
        if not PHONE_RE.match(phone):
            raise serializers.ValidationError("Enter a phone number.")
        if User.objects.filter(phone=phone).exists():
            raise serializers.ValidationError("An account with this phone number already exists.")
        return phone

    def validate_date_of_birth(self, value):
        require_adult(value)
        return value

    def validate_transaction_pin(self, value):
        if not value.isdigit() or len(value) != 4:
            raise serializers.ValidationError("Transaction PIN must be exactly 4 digits.")
        if value in {"0000", "1111", "1234", "4321"}:
            raise serializers.ValidationError("Choose a less predictable transaction PIN.")
        return value

    def validate_terms_accepted(self, value):
        if not value:
            raise serializers.ValidationError("You must accept the terms to open an account.")
        return value

    def validate_timezone(self, value):
        if not value:
            return ""
        try:
            resolve_timezone(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(str(exc)) from exc
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        user = User(email=attrs["email"], first_name=attrs["first_name"], last_name=attrs["last_name"])
        try:
            password_validation.validate_password(attrs["password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    remember_me = serializers.BooleanField(required=False, default=False)
    otp = serializers.CharField(required=False, allow_blank=True)


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class TokenSerializer(serializers.Serializer):
    token = serializers.CharField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Passwords do not match."})
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        try:
            password_validation.validate_password(attrs["password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return attrs


class PinSerializer(serializers.Serializer):
    pin = serializers.RegexField(regex=r"^\d{4}$")
    current_pin = serializers.RegexField(regex=r"^\d{4}$", required=False)
    password = serializers.CharField(required=False, write_only=True)


class MfaCodeSerializer(serializers.Serializer):
    otp = serializers.CharField(max_length=8)


class SessionUserSerializer(serializers.ModelSerializer):
    customer_number = serializers.SerializerMethodField()
    kyc_status = serializers.SerializerMethodField()
    pin_set = serializers.BooleanField(read_only=True)
    profile_image = serializers.SerializerMethodField()
    site_terms_accepted = serializers.BooleanField(read_only=True)
    site_terms_version = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "middle_name",
            "last_name",
            "phone",
            "email_verified",
            "mfa_enabled",
            "timezone",
            "customer_number",
            "kyc_status",
            "pin_set",
            "profile_image",
            "site_terms_accepted",
            "site_terms_version",
        ]

    def get_customer_number(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.customer_number if profile else ""

    def get_kyc_status(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.kyc_status if profile else CustomerProfile.KycStatus.UNVERIFIED

    def get_profile_image(self, obj):
        profile = getattr(obj, "profile", None)
        request = self.context.get("request")
        if not profile or not profile.profile_image:
            return ""
        url = profile.profile_image.url
        return request.build_absolute_uri(url) if request and url.startswith("/") else url


def lockout_message(user: User) -> str | None:
    if user.locked_until and user.locked_until > timezone.now():
        return "This account is temporarily locked after too many failed sign-in attempts. Try again later."
    return None


def register_failure(user: User) -> None:
    user.failed_login_attempts += 1
    if user.failed_login_attempts >= 5:
        user.locked_until = timezone.now() + timezone.timedelta(minutes=15)
        user.failed_login_attempts = 0
    user.save(update_fields=["failed_login_attempts", "locked_until"])


def clear_failures(user: User) -> None:
    if user.failed_login_attempts or user.locked_until:
        user.failed_login_attempts = 0
        user.locked_until = None
        user.save(update_fields=["failed_login_attempts", "locked_until"])


def hash_pin(pin: str) -> str:
    return make_password(pin)


def pin_matches(user: User, pin: str) -> bool:
    return bool(user.transaction_pin) and check_password(pin, user.transaction_pin)


def set_mfa_secret(user: User, secret: str) -> None:
    user.mfa_secret = encrypt_text(secret)
    user.save(update_fields=["mfa_secret"])


def get_mfa_secret(user: User) -> str:
    return decrypt_text(user.mfa_secret)


def authenticate_user(email: str, password: str):
    return authenticate(username=email.lower(), password=password)
