from django.db import connection
from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.constants import CURRENCIES, SANDBOX_BANKS


class HealthView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        database = "ok"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            database = "unavailable"
            return Response({"status": "degraded", "database": database, "sandbox": True}, status=503)
        return Response({"status": "ok", "database": database, "sandbox": True, "time": timezone.now().isoformat()})


class ServerTimeView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"utc": timezone.now().isoformat()})


class ReferenceView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "sandbox": True,
                "currencies": [{"code": code, "name": name} for code, name in CURRENCIES],
                "banks": SANDBOX_BANKS,
                "notice": (
                    "Bellmont Trust Bank is running as a sandbox. Balances and payment "
                    "instructions are simulated and are not real-world money movement."
                ),
            }
        )


class ApiIndexView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            {
                "name": "Bellmont Trust Bank API",
                "version": "v1",
                "sandbox": True,
                "documentation": {"redoc": "/api/redoc/", "swagger": "/api/docs/", "schema": "/api/schema/"},
                "health": "/api/v1/health/",
            }
        )
