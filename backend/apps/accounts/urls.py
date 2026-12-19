from django.urls import path

from apps.accounts import views

urlpatterns = [
    path("register/", views.RegisterView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("refresh/", views.RefreshView.as_view()),
    path("verify-email/", views.VerifyEmailView.as_view()),
    path("resend-verification/", views.ResendVerificationView.as_view()),
    path("forgot-password/", views.ForgotPasswordView.as_view()),
    path("reset-password/", views.ResetPasswordView.as_view()),
    path("me/", views.MeView.as_view()),
    path("accept-terms/", views.AcceptTermsView.as_view()),
    path("change-password/", views.ChangePasswordView.as_view()),
    path("pin/", views.PinView.as_view()),
    path("mfa/setup/", views.MfaSetupView.as_view()),
    path("mfa/confirm/", views.MfaConfirmView.as_view()),
    path("mfa/disable/", views.MfaDisableView.as_view()),
]
