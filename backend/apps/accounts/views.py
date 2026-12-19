import pyotp
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.auth import clear_refresh_cookie, issue_tokens, set_refresh_cookie
from apps.accounts.mail import consume_email_token, send_reset_email, send_verification_email
from apps.accounts.models import User
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    EmailSerializer,
    LoginSerializer,
    MfaCodeSerializer,
    PinSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    SessionUserSerializer,
    TokenSerializer,
    authenticate_user,
    clear_failures,
    get_mfa_secret,
    hash_pin,
    lockout_message,
    pin_matches,
    register_failure,
    set_mfa_secret,
)
from apps.accounts.tokens import EmailToken
from apps.audit.services import record_audit
from apps.banking.services import open_checking_account
from apps.notifications.models import Notification
from apps.notifications.services import notify


class AuthThrottle(AnonRateThrottle):
    scope = "auth"


def session_payload(user, request, remember_me=False):
    access, refresh = issue_tokens(user, remember_me)
    data = {
        "access": access,
        "user": SessionUserSerializer(user, context={"request": request}).data,
        "sandbox": True,
    }
    response = Response(data)
    set_refresh_cookie(response, refresh, remember_me)
    return response


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    @transaction.atomic
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            first_name=data["first_name"].strip(),
            middle_name=data.get("middle_name", "").strip(),
            last_name=data["last_name"].strip(),
            phone=data["phone"],
            date_of_birth=data["date_of_birth"],
            country=data["country"].strip(),
            address_line1=data["address_line1"].strip(),
            address_line2=data.get("address_line2", "").strip(),
            city=data["city"].strip(),
            state=data.get("state", "").strip(),
            postal_code=data.get("postal_code", "").strip(),
            terms_accepted_at=timezone.now(),
            timezone=data.get("timezone", ""),
            transaction_pin=hash_pin(data["transaction_pin"]),
        )
        open_checking_account(user=user, currency=data["currency"])
        send_verification_email(user)
        notify(
            user,
            title="Welcome to Bellmont Trust Bank",
            body="Verify your email to continue. This environment is a sandbox; balances start at zero until a deposit is verified.",
            category=Notification.Category.ACCOUNT,
            link="/app/settings",
        )
        record_audit(actor=user, action="register", target=user, request=request, message="Customer registered")
        return Response(
            {
                "detail": "Account created.",
                "email": user.email,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        user = User.objects.filter(email__iexact=email).first()
        if user:
            locked = lockout_message(user)
            if locked:
                return Response({"detail": locked, "errors": {}}, status=status.HTTP_423_LOCKED)
        authenticated = authenticate_user(email, serializer.validated_data["password"]) if user and user.is_active else None
        if authenticated is None:
            if user:
                register_failure(user)
                record_audit(actor=user, action="login_failed", target=user, request=request)
            return Response({"detail": "Email or password is incorrect.", "errors": {}}, status=status.HTTP_401_UNAUTHORIZED)
        if authenticated.mfa_enabled:
            otp = serializer.validated_data.get("otp", "").strip()
            secret = get_mfa_secret(authenticated)
            if not otp or not secret or not pyotp.TOTP(secret).verify(otp, valid_window=1):
                return Response(
                    {"detail": "Enter the code from your authenticator app.", "errors": {"otp": ["A valid code is required."]}, "mfa_required": True},
                    status=status.HTTP_401_UNAUTHORIZED,
                )
        clear_failures(authenticated)
        record_audit(actor=authenticated, action="login", target=authenticated, request=request)
        return session_payload(authenticated, request, serializer.validated_data.get("remember_me", False))


class RefreshView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        from django.conf import settings

        raw = request.data.get("refresh") or request.COOKIES.get(settings.AUTH_COOKIE_NAME)
        if not raw:
            return Response({"detail": "Refresh token is missing.", "errors": {}}, status=401)
        try:
            token = RefreshToken(raw)
            user = User.objects.get(pk=token["user_id"], is_active=True)
            token.blacklist()
        except (TokenError, User.DoesNotExist, KeyError):
            response = Response({"detail": "Session expired. Sign in again.", "errors": {}}, status=401)
            clear_refresh_cookie(response)
            return response
        remember = bool(token.get("remember", False))
        access, refresh = issue_tokens(user, remember)
        response = Response({"access": access, "user": SessionUserSerializer(user, context={"request": request}).data})
        set_refresh_cookie(response, refresh, remember)
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        from django.conf import settings

        raw = request.data.get("refresh") or request.COOKIES.get(settings.AUTH_COOKIE_NAME)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        if request.user and request.user.is_authenticated:
            record_audit(actor=request.user, action="logout", target=request.user, request=request)
        response = Response({"detail": "Signed out."})
        clear_refresh_cookie(response)
        return response


class VerifyEmailView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = TokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = consume_email_token(serializer.validated_data["token"], EmailToken.Purpose.VERIFY)
        if record is None:
            return Response({"detail": "This verification link is invalid or has expired.", "errors": {}}, status=400)
        user = record.user
        user.email_verified = True
        user.save(update_fields=["email_verified"])
        record.used_at = timezone.now()
        record.save(update_fields=["used_at"])
        notify(user, title="Email verified", body="Your email address is verified.", category=Notification.Category.ACCOUNT)
        record_audit(actor=user, action="email_verified", target=user, request=request)
        return Response({"detail": "Email verified. You can sign in."})


class ResendVerificationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"]).first()
        if user and not user.email_verified:
            send_verification_email(user)
        return Response({"detail": "If that account still needs verification, a new email has been sent."})


class ForgotPasswordView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = EmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"], is_active=True).first()
        if user:
            send_reset_email(user)
            record_audit(actor=user, action="password_reset_requested", target=user, request=request)
        return Response({"detail": "If an account exists for that email, a reset link has been sent."})


class ResetPasswordView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthThrottle]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = consume_email_token(serializer.validated_data["token"], EmailToken.Purpose.RESET)
        if record is None:
            return Response({"detail": "This reset link is invalid or has expired.", "errors": {}}, status=400)
        user = record.user
        try:
            password_validation.validate_password(serializer.validated_data["password"], user)
        except DjangoValidationError as exc:
            return Response({"detail": "Please correct the highlighted fields.", "errors": {"password": list(exc.messages)}}, status=400)
        user.set_password(serializer.validated_data["password"])
        user.failed_login_attempts = 0
        user.locked_until = None
        user.save()
        record.used_at = timezone.now()
        record.save(update_fields=["used_at"])
        notify(user, title="Password changed", body="Your password was reset.", category=Notification.Category.SECURITY)
        record_audit(actor=user, action="password_reset", target=user, request=request)
        return Response({"detail": "Password updated. You can sign in."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(SessionUserSerializer(request.user, context={"request": request}).data)


class AcceptTermsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from apps.accounts.terms import SITE_TERMS_DOMAIN, SITE_TERMS_VERSION

        version = str(request.data.get("version") or SITE_TERMS_VERSION).strip()
        if version != SITE_TERMS_VERSION:
            return Response({"detail": "Accept the current website terms to continue.", "errors": {}}, status=400)
        request.user.site_terms_accepted_at = timezone.now()
        request.user.site_terms_version = SITE_TERMS_VERSION
        request.user.save(update_fields=["site_terms_accepted_at", "site_terms_version"])
        record_audit(
            actor=request.user,
            action="site_terms_accepted",
            target=request.user,
            request=request,
            message=f"Accepted website terms for {SITE_TERMS_DOMAIN}",
            metadata={"version": SITE_TERMS_VERSION, "domain": SITE_TERMS_DOMAIN},
        )
        return Response(
            {
                "detail": "Terms accepted.",
                "user": SessionUserSerializer(request.user, context={"request": request}).data,
            }
        )


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["password"])
        request.user.save()
        notify(request.user, title="Password updated", body="Your password was changed from account settings.", category=Notification.Category.SECURITY)
        record_audit(actor=request.user, action="password_changed", target=request.user, request=request)
        return Response({"detail": "Password updated. Sign in again with the new password."})


class PinView(APIView):
    def post(self, request):
        serializer = PinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if user.pin_set:
            current = serializer.validated_data.get("current_pin")
            password = serializer.validated_data.get("password")
            if not ((current and pin_matches(user, current)) or (password and user.check_password(password))):
                return Response({"detail": "Confirm your current PIN or password before changing it.", "errors": {}}, status=400)
        user.transaction_pin = hash_pin(serializer.validated_data["pin"])
        user.save(update_fields=["transaction_pin"])
        notify(user, title="Transaction PIN updated", body="Your transaction PIN was changed.", category=Notification.Category.SECURITY)
        record_audit(actor=user, action="pin_updated", target=user, request=request)
        return Response({"detail": "Transaction PIN saved."})


class MfaSetupView(APIView):
    def post(self, request):
        secret = pyotp.random_base32()
        set_mfa_secret(request.user, secret)
        request.user.mfa_enabled = False
        request.user.save(update_fields=["mfa_enabled"])
        uri = pyotp.totp.TOTP(secret).provisioning_uri(name=request.user.email, issuer_name="Bellmont Trust Bank")
        return Response({"secret": secret, "otpauth_url": uri, "detail": "Scan the secret in your authenticator app, then confirm with a code."})


class MfaConfirmView(APIView):
    def post(self, request):
        serializer = MfaCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        secret = get_mfa_secret(request.user)
        if not secret or not pyotp.TOTP(secret).verify(serializer.validated_data["otp"], valid_window=1):
            return Response({"detail": "That authenticator code is not valid.", "errors": {}}, status=400)
        request.user.mfa_enabled = True
        request.user.save(update_fields=["mfa_enabled"])
        notify(request.user, title="Two-factor authentication enabled", body="Sign-in now requires an authenticator code.", category=Notification.Category.SECURITY)
        record_audit(actor=request.user, action="mfa_enabled", target=request.user, request=request)
        return Response({"detail": "Multi-factor authentication is enabled."})


class MfaDisableView(APIView):
    def post(self, request):
        serializer = MfaCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        secret = get_mfa_secret(request.user)
        if not secret or not pyotp.TOTP(secret).verify(serializer.validated_data["otp"], valid_window=1):
            return Response({"detail": "That authenticator code is not valid.", "errors": {}}, status=400)
        request.user.mfa_enabled = False
        request.user.mfa_secret = ""
        request.user.save(update_fields=["mfa_enabled", "mfa_secret"])
        record_audit(actor=request.user, action="mfa_disabled", target=request.user, request=request)
        return Response({"detail": "Multi-factor authentication is disabled."})
