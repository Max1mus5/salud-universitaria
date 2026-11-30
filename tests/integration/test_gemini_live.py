import asyncio
import os
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from src.api.dependencies import get_current_principal
from src.main import create_app


pytestmark = pytest.mark.skipif(
    os.getenv("RUN_GEMINI_INTEGRATION_TESTS") != "1",
    reason="Set RUN_GEMINI_INTEGRATION_TESTS=1 to make a live Gemini request",
)


def test_gemini_chat_api_returns_a_bounded_spanish_wellbeing_answer() -> None:
    app = create_app()
    app.dependency_overrides[get_current_principal] = lambda: SimpleNamespace(
        user=SimpleNamespace(role="student"),
        session=SimpleNamespace(),
    )
    response = TestClient(app).post(
        "/api/v1/chatbot/message",
        json={"message": "Estoy estresado por un examen. ¿Qué apoyo general me recomiendas?"},
    )

    assert response.status_code == 200
    answer = response.json()["response"]
    assert answer.strip()
    assert len(answer.split()) <= 120
