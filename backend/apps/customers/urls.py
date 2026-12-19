from django.urls import path

from apps.customers.views import KycSubmitView, ProfileImageView, ProfileView, SettingsView

urlpatterns = [
    path("profile/", ProfileView.as_view()),
    path("settings/", SettingsView.as_view()),
    path("profile-image/", ProfileImageView.as_view()),
    path("kyc/", KycSubmitView.as_view()),
]
