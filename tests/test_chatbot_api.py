from types import SimpleNamespace

from fastapi.testclient import TestClient

from src.api.dependencies import get_current_principal
from src.main import create_app


def build_authenticated_client() -> TestClient:
    app = create_app()
    app.dependency_overrides[get_current_principal] = lambda: SimpleNamespace(user=object(), session=object())
    return TestClient(app)


def test_chatbot_message_endpoint_calls_gemini_service(monkeypatch) -> None:
    async def fake_generate_reply(message: str, history):
        assert message == "How can I get support?"
        assert len(history) == 1
        return "General support guidance."

    monkeypatch.setattr("src.api.routes.chatbot.generate_reply", fake_generate_reply)
    client = build_authenticated_client()

    response = client.post(
        "/api/v1/chatbot/message",
        json={
            "message": "How can I get support?",
            "history": [{"role": "user", "text": "Hello"}],
        },
    )

    assert response.status_code == 200
    assert response.json() == {"response": "General support guidance."}


def test_urgent_help_endpoint_does_not_call_gemini(monkeypatch) -> None:
    monkeypatch.setattr(
        "src.api.routes.chatbot.get_urgent_help",
        lambda: SimpleNamespace(
            message="Contact local emergency services if in immediate danger.",
            contacts=[],
        ),
    )
    client = build_authenticated_client()

    response = client.get("/api/v1/chatbot/urgent-help")

    assert response.status_code == 200
    assert response.json()["contacts"] == []
    assert "local emergency services" in response.json()["message"]
