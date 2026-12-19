from django.urls import path

from apps.cards.views import CardActionView, CardApplyView, CardListView

urlpatterns = [
    path("", CardListView.as_view()),
    path("apply/", CardApplyView.as_view()),
    path("<int:pk>/freeze/", CardActionView.as_view(), {"action": "freeze"}),
    path("<int:pk>/unfreeze/", CardActionView.as_view(), {"action": "unfreeze"}),
    path("<int:pk>/block/", CardActionView.as_view(), {"action": "block"}),
    path("<int:pk>/replace/", CardActionView.as_view(), {"action": "replace"}),
]
