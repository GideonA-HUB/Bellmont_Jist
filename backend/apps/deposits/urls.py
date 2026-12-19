from django.urls import path

from apps.deposits.services import DepositDetailView, DepositListCreateView

urlpatterns = [
    path("", DepositListCreateView.as_view()),
    path("<int:pk>/", DepositDetailView.as_view()),
]
