from fastapi.testclient import TestClient

import src.main as main
from src.core.config import Settings


def test_cors_preflight_allows_configured_frontend_origin(monkeypatch) -> None:
    settings = Settings(cors_origins="https://zu.example.edu")
    monkeypatch.setattr(main, "get_settings", lambda: settings)
    client = TestClient(main.create_app())

    response = client.options(
        "/api/v1/auth/register",
        headers={
            "Origin": "https://zu.example.edu",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "https://zu.example.edu"
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_preflight_does_not_allow_unconfigured_origin(monkeypatch) -> None:
    monkeypatch.setattr(main, "get_settings", lambda: Settings(cors_origins="https://zu.example.edu"))
    client = TestClient(main.create_app())

    response = client.options(
        "/api/v1/auth/register",
        headers={
            "Origin": "https://not-zu.example.edu",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers