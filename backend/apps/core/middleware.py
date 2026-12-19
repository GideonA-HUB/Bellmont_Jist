import logging
import time

logger = logging.getLogger("btb")


class RequestLogMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        started = time.monotonic()
        response = self.get_response(request)
        if request.path.startswith("/api/"):
            elapsed = int((time.monotonic() - started) * 1000)
            logger.info("%s %s %s %sms", request.method, request.path, response.status_code, elapsed)
        return response


class SiteTermsAPIMiddleware:
    EXEMPT_PREFIXES = (
        "/api/v1/auth/",
        "/api/v1/health/",
        "/api/v1/site-assets/",
        "/api/v1/content/",
        "/api/v1/reference/",
        "/api/schema/",
        "/api/docs/",
        "/api/redoc/",
    )

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path
        if path.startswith("/api/v1/") and not path.startswith(self.EXEMPT_PREFIXES):
            header = request.META.get("HTTP_AUTHORIZATION", "")
            if header.startswith("Bearer "):
                from django.http import JsonResponse
                from rest_framework_simplejwt.authentication import JWTAuthentication
                from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

                try:
                    authenticated = JWTAuthentication().authenticate(request)
                except (InvalidToken, TokenError, Exception):
                    authenticated = None
                if authenticated:
                    user, _token = authenticated
                    if not user.site_terms_accepted:
                        return JsonResponse(
                            {
                                "detail": "Accept the website terms for bellmonttrustbank.com before using online banking.",
                                "errors": {},
                            },
                            status=403,
                        )
        return self.get_response(request)


class SecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.setdefault("Referrer-Policy", "same-origin")
        response.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        response.setdefault("X-Content-Type-Options", "nosniff")
        response.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data: blob: https://res.cloudinary.com; "
            "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
            "font-src 'self' data: https://cdn.jsdelivr.net; connect-src 'self'",
        )
        return response
