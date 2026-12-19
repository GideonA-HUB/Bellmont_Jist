from django.urls import path

from apps.siteassets.views import ContactCreateView, ContentView

urlpatterns = [
    path("", ContentView.as_view()),
    path("contact/", ContactCreateView.as_view()),
]
