from django.conf import settings
from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path, re_path
from django.views.decorators.http import require_GET
from django.views.generic import RedirectView
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView

from apps.core.spa import spa_index

admin.site.site_header = "Bellmont Trust Bank"
admin.site.site_title = "BTB Administration"
admin.site.index_title = "Sandbox operations"


@require_GET
def robots_txt(request):
    body = "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nSitemap: /sitemap.xml\n"
    return HttpResponse(body, content_type="text/plain")


@require_GET
def sitemap_xml(request):
    paths = ["/", "/about", "/personal", "/business", "/services", "/security", "/contact", "/login", "/register"]
    urls = "".join(f"<url><loc>{request.build_absolute_uri(path)}</loc></url>" for path in paths)
    xml = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'
    return HttpResponse(xml, content_type="application/xml")


urlpatterns = [
    path("admin", RedirectView.as_view(url="/admin/", permanent=False)),
    path("admin/", admin.site.urls),
    path("api/", include("apps.core.urls")),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/customers/", include("apps.customers.urls")),
    path("api/v1/accounts/", include("apps.banking.urls")),
    path("api/v1/transactions/", include("apps.banking.transaction_urls")),
    path("api/v1/transfers/", include("apps.transfers.urls")),
    path("api/v1/deposits/", include("apps.deposits.urls")),
    path("api/v1/cards/", include("apps.cards.urls")),
    path("api/v1/loans/", include("apps.loans.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/support/", include("apps.support.urls")),
    path("api/v1/site-assets/", include("apps.siteassets.urls")),
    path("api/v1/content/", include("apps.sitecontent.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    path("robots.txt", robots_txt),
    path("sitemap.xml", sitemap_xml),
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
    re_path(r"^(?!api(?:/|$)|admin(?:/|$)|static(?:/|$)|media(?:/|$)).*$", spa_index),
]
