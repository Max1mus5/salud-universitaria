import asyncio
from types import SimpleNamespace

import pytest
from pydantic import SecretStr

from src.core.config import Settings
from src.services import chatbot


class FakeModels:
    def __init__(self) -> None:
        self.request = None

    async def generate_content(self, **request):
        self.request = request
        return SimpleNamespace(text="Orientación general de prueba.")


def test_generate_reply_uses_configured_model_and_safety_instruction(monkeypatch) -> None:
    models = FakeModels()
    client = SimpleNamespace(aio=SimpleNamespace(models=models))
    settings = Settings(gemini_api_key=SecretStr("test-key"), gemini_model="gemini-test")
    monkeypatch.setattr(chatbot, "get_settings", lambda: settings)
    monkeypatch.setattr(chatbot, "get_gemini_client", lambda: client)

    result = asyncio.run(chatbot.generate_reply("¿Cómo puedo pedir una cita?", []))

    assert result == "Orientación general de prueba."
    assert models.request["model"] == "gemini-test"
    assert models.request["contents"][-1].parts[0].text == "¿Cómo puedo pedir una cita?"
    assert "No diagnostiques" in models.request["config"].system_instruction
    assert "diario reflexivo" in models.request["config"].system_instruction
    assert "psicología/PAI" in models.request["config"].system_instruction
    assert "No afirmes tener memoria entre sesiones" in models.request["config"].system_instruction
    assert "No afirmes que la conversación tiene confidencialidad clínica" in models.request["config"].system_instruction
    assert models.request["config"].max_output_tokens == 250
    assert models.request["config"].thinking_config.thinking_budget == 0


def test_generate_reply_rejects_missing_api_key(monkeypatch) -> None:
    monkeypatch.setattr(chatbot, "get_settings", lambda: Settings(gemini_api_key=None))

    with pytest.raises(chatbot.GeminiConfigurationError):
        asyncio.run(chatbot.generate_reply("hello", []))


def test_gemini_client_uses_bounded_request_timeout(monkeypatch) -> None:
    settings = Settings(gemini_api_key=SecretStr("test-key"))
    captured = {}

    def fake_client(**options):
        captured.update(options)
        return object()

    chatbot.get_gemini_client.cache_clear()
    monkeypatch.setattr(chatbot, "get_settings", lambda: settings)
    monkeypatch.setattr(chatbot.genai, "Client", fake_client)
    try:
        chatbot.get_gemini_client()
    finally:
        chatbot.get_gemini_client.cache_clear()

    assert captured["http_options"].timeout == 20_000


def test_urgent_help_has_no_unverified_contacts_by_default(monkeypatch) -> None:
    monkeypatch.setattr(chatbot, "get_settings", lambda: Settings(urgent_contacts_json="[]"))

    response = chatbot.get_urgent_help()

    assert response.contacts == []
    assert "servicios de emergencia de tu localidad" in response.message