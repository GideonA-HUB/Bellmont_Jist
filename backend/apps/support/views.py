from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.crypto import new_reference
from apps.support.models import SupportMessage, SupportTicket


def serialize_ticket(item: SupportTicket, include_messages=False) -> dict:
    data = {
        "id": item.id,
        "reference": item.reference,
        "category": item.category,
        "subject": item.subject,
        "status": item.status,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }
    if include_messages:
        data["messages"] = [
            {
                "id": message.id,
                "author": message.author.full_name if not message.is_staff_reply else "Bellmont Support",
                "body": message.body,
                "is_staff_reply": message.is_staff_reply,
                "attachment": message.attachment.url if message.attachment else "",
                "created_at": message.created_at.isoformat(),
            }
            for message in item.messages.select_related("author")
        ]
    return data


class TicketListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        tickets = SupportTicket.objects.filter(customer=request.user)
        return Response({"results": [serialize_ticket(item) for item in tickets]})

    def post(self, request):
        category = request.data.get("category")
        subject = str(request.data.get("subject") or "").strip()
        body = str(request.data.get("body") or "").strip()
        if category not in SupportTicket.Category.values:
            raise ValidationError({"category": "Choose a ticket category."})
        if len(subject) < 4 or len(body) < 10:
            raise ValidationError({"detail": "Add a subject and a clear description of the issue."})
        ticket = SupportTicket.objects.create(
            reference=new_reference("TKT"),
            customer=request.user,
            category=category,
            subject=subject,
        )
        attachment = request.FILES.get("attachment")
        if attachment and not attachment.size:
            attachment = None
        if attachment and attachment.size > 4 * 1024 * 1024:
            ticket.delete()
            raise ValidationError({"attachment": "Attachment must be 4 MB or smaller."})
        message = SupportMessage(ticket=ticket, author=request.user, body=body)
        if attachment:
            message.attachment = attachment
        message.save()
        return Response(serialize_ticket(ticket, include_messages=True), status=201)


class TicketDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        ticket = SupportTicket.objects.filter(customer=request.user, pk=pk).first()
        if ticket is None:
            return Response({"detail": "Ticket not found.", "errors": {}}, status=404)
        return Response(serialize_ticket(ticket, include_messages=True))


class TicketReplyView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        ticket = SupportTicket.objects.filter(customer=request.user, pk=pk).first()
        if ticket is None:
            return Response({"detail": "Ticket not found.", "errors": {}}, status=404)
        if ticket.status in {SupportTicket.Status.CLOSED, SupportTicket.Status.RESOLVED}:
            raise ValidationError({"detail": "This ticket is closed."})
        body = str(request.data.get("body") or "").strip()
        if len(body) < 2:
            raise ValidationError({"body": "Write a reply."})
        attachment = request.FILES.get("attachment")
        if attachment and not attachment.size:
            attachment = None
        message = SupportMessage(ticket=ticket, author=request.user, body=body)
        if attachment:
            message.attachment = attachment
        message.save()
        ticket.status = SupportTicket.Status.OPEN
        ticket.save(update_fields=["status", "updated_at"])
        return Response(serialize_ticket(ticket, include_messages=True))
