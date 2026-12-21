from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from apps.accounts.models import User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    ordering = ("email",)
    list_display = ("email", "full_name", "email_verified", "site_terms_version", "is_active", "is_staff", "mfa_enabled", "date_joined")
    list_filter = ("email_verified", "is_active", "is_staff", "mfa_enabled", "site_terms_version")
    search_fields = ("email", "first_name", "last_name", "phone")
    readonly_fields = (
        "failed_login_attempts",
        "locked_until",
        "last_login",
        "date_joined",
        "transaction_pin",
        "mfa_secret",
        "site_terms_accepted_at",
        "site_terms_version",
    )
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Identity", {"fields": ("first_name", "middle_name", "last_name", "phone", "date_of_birth", "country")}),
        ("Address", {"fields": ("address_line1", "address_line2", "city", "state", "postal_code", "timezone")}),
        ("Status", {"fields": ("email_verified", "is_active", "is_staff", "is_superuser", "mfa_enabled", "failed_login_attempts", "locked_until")}),
        ("Sensitive", {"fields": ("transaction_pin", "mfa_secret")}),
        ("Permissions", {"fields": ("groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login", "date_joined", "terms_accepted_at", "site_terms_accepted_at", "site_terms_version")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "first_name", "last_name", "phone", "password1", "password2", "email_verified", "is_active", "is_staff", "is_superuser")}),
    )
    filter_horizontal = ("groups", "user_permissions")
