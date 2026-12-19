from django.urls import path

from apps.transfers.services import (
    BeneficiaryListView,
    InternationalHistoryView,
    InternationalQuoteView,
    InternationalTransferView,
    LocalHistoryView,
    LocalQuoteView,
    LocalTransferView,
    TransferHistoryView,
)

urlpatterns = [
    path("local/", LocalTransferView.as_view()),
    path("local/quote/", LocalQuoteView.as_view()),
    path("local/history/", LocalHistoryView.as_view()),
    path("international/", InternationalTransferView.as_view()),
    path("international/quote/", InternationalQuoteView.as_view()),
    path("international/history/", InternationalHistoryView.as_view()),
    path("history/", TransferHistoryView.as_view()),
    path("beneficiaries/", BeneficiaryListView.as_view()),
]
