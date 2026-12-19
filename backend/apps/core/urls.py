from django.urls import path

from apps.core.views import ApiIndexView, HealthView, ReferenceView, ServerTimeView

urlpatterns = [
    path("", ApiIndexView.as_view(), name="api-index"),
    path("health/", HealthView.as_view(), name="health"),
    path("time/", ServerTimeView.as_view(), name="server-time"),
    path("reference/", ReferenceView.as_view(), name="reference"),
]
