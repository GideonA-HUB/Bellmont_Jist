from django.urls import path

from apps.banking import views

urlpatterns = [
    path("", views.AccountListView.as_view()),
    path("summary/", views.AccountSummaryView.as_view()),
    path("<int:pk>/", views.AccountDetailView.as_view()),
]
