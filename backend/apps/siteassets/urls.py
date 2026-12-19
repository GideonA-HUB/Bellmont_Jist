from django.urls import path

from apps.siteassets.views import SiteAssetView

urlpatterns = [
    path("", SiteAssetView.as_view()),
]
