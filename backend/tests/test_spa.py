from pathlib import Path

import pytest
from django.test import override_settings
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_spa_routes_serve_index(tmp_path):
    index = tmp_path / "index.html"
    index.write_text("<html><body>Bellmont Trust Bank</body></html>", encoding="utf-8")
    with override_settings(FRONTEND_DIST=Path(tmp_path)):
        client = APIClient()
        response = client.get("/login")
        assert response.status_code == 200
        assert b"Bellmont Trust Bank" in response.content
        health = client.get("/api/v1/health/")
        assert health.status_code == 200
        admin_redirect = client.get("/admin")
        assert admin_redirect.status_code in {301, 302}
        assert admin_redirect["Location"].endswith("/admin/")
        admin_login = client.get("/admin/")
        assert admin_login.status_code in {301, 302}
        assert "/admin/login/" in admin_login["Location"]
