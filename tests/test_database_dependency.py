from types import SimpleNamespace

from fastapi.testclient import TestClient

from src.db import database
from src.main import app


def test_registration_reports_database_configuration_as_503(monkeypatch) -> None:
    monkeypatch.setattr(database, "get_settings", lambda: SimpleNamespace(database_url=None))

    response = TestClient(app).post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Student",
            "email": "student@example.edu",
            "password": "strong-test-password",
            "consent_accepted": True,
        },
    )

    assert response.status_code == 503
    assert response.json() == {"detail": "Set DATABASE_URL in the project root .env file."}