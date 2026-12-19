from django.urls import path

from apps.banking.views import TransactionDetailView, TransactionListView, TransactionReceiptView

urlpatterns = [
    path("", TransactionListView.as_view()),
    path("<int:pk>/", TransactionDetailView.as_view()),
    path("<int:pk>/receipt/", TransactionReceiptView.as_view()),
]
