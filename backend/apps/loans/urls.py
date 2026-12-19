from django.urls import path

from apps.loans.views import LoanDetailView, LoanListCreateView, LoanRepayView

urlpatterns = [
    path("", LoanListCreateView.as_view()),
    path("history/", LoanListCreateView.as_view()),
    path("<int:pk>/", LoanDetailView.as_view()),
    path("<int:pk>/repay/", LoanRepayView.as_view()),
]
