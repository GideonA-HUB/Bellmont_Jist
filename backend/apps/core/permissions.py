from rest_framework.permissions import BasePermission


class IsEmailVerified(BasePermission):
    message = "Verify your email address before moving money or submitting this request."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.email_verified)


class IsKycVerified(BasePermission):
    message = "Identity verification must be approved before this request can be submitted."

    def has_permission(self, request, view):
        profile = getattr(request.user, "profile", None)
        return bool(profile and profile.kyc_status == profile.KycStatus.VERIFIED)
