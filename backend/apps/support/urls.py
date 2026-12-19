from django.urls import path

from apps.support.views import TicketDetailView, TicketListCreateView, TicketReplyView

urlpatterns = [
    path("tickets/", TicketListCreateView.as_view()),
    path("tickets/<int:pk>/", TicketDetailView.as_view()),
    path("tickets/<int:pk>/reply/", TicketReplyView.as_view()),
]
