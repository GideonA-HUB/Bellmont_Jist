from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Notification


class NotificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        unread = request.query_params.get("unread")
        if unread in {"1", "true"}:
            qs = qs.filter(is_read=False)
        return Response(
            {
                "unread_count": Notification.objects.filter(user=request.user, is_read=False).count(),
                "results": [
                    {
                        "id": item.id,
                        "title": item.title,
                        "body": item.body,
                        "category": item.category,
                        "is_read": item.is_read,
                        "link": item.link,
                        "created_at": item.created_at.isoformat(),
                    }
                    for item in qs[:100]
                ],
            }
        )


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        item = Notification.objects.filter(user=request.user, pk=pk).first()
        if item is None:
            return Response({"detail": "Notification not found.", "errors": {}}, status=404)
        item.is_read = True
        item.save(update_fields=["is_read"])
        return Response({"id": item.id, "is_read": True})


class NotificationReadAllView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})
