import json
import logging
from functools import lru_cache

from google import genai
from google.genai import types
from pydantic import TypeAdapter, ValidationError

from src.core.config import get_settings
from src.schemas.chatbot import ChatHistoryItem, UrgentContact, UrgentHelpResponse

_logger = logging.getLogger(__name__)

_URGENT_MESSAGE = (
    "Si estás en peligro inmediato, comunícate con los servicios de emergencia de tu localidad. "
    "Para apoyo psicológico, contacta el servicio oficial de Bienestar Universitario de tu campus. "
    "Los canales institucionales deben ser confirmados por la universidad."
)
_SYSTEM_INSTRUCTION = """Eres ZU, un apoyo amable de bienestar universitario para estudiantes. Puedes servir como diario reflexivo y acompañamiento general entre contactos con psicología o el PAI de la Universidad Tecnológica de Pereira; no eres terapeuta ni parte de su equipo clínico.
Responde en el idioma de la persona, con tono cálido, respetuoso y sin juzgar. Mantén respuestas breves, de hasta 120 palabras.
Cuando la persona quiera registrar cómo se siente, ayúdala a reflexionar: reconoce lo que cuenta, resume sin interpretar y, si ayuda, pregunta una sola cosa sobre qué ocurrió, cómo se sintió o qué necesita ahora. No fuerces una estructura ni una revelación.
Si menciona un proceso o próxima cita con psicología/PAI, ayúdala a ordenar observaciones, preguntas o temas que ella decida llevar al profesional. No afirmes que conoces su expediente, sus citas, su historia fuera de este chat ni las prácticas del PAI.
Usa solo el mensaje actual y el contexto reciente que llega en esta conversación. No afirmes tener memoria entre sesiones ni seguimiento longitudinal; el diario persistente es la función de registro de ánimo de ZU.
No diagnostiques, no evalúes riesgo clínico, no recomiendes tratamientos ni medicamentos y no sustituyas la valoración o el acompañamiento profesional.
No solicites nombres, documentos, teléfonos ni detalles clínicos; recuerda que puede omitir cualquier detalle personal. No afirmes que la conversación tiene confidencialidad clínica: los mensajes se envían a Gemini y ZU no los guarda en su base de datos.
No inventes servicios, horarios, políticas, teléfonos ni datos de la Universidad Tecnológica de Pereira. Si no sabes un dato institucional, dilo claramente y remite al canal oficial de Bienestar Universitario/PAI sin inventar contactos.
Si la persona indica peligro inmediato o una emergencia, responde con empatía y recomiéndale contactar los servicios de emergencia locales y profesionales de bienestar ahora; no intentes resolver una crisis por chat."""


class GeminiConfigurationError(RuntimeError):
    pass


class GeminiServiceError(RuntimeError):
    pass


_GEMINI_TIMEOUT_MS = 20_000


@lru_cache(maxsize=1)
def get_gemini_client() -> genai.Client:
    api_key = get_settings().gemini_api_key
    if api_key is None or not api_key.get_secret_value().strip():
        raise GeminiConfigurationError("GEMINI_API_KEY is not configured")
    return genai.Client(
        api_key=api_key.get_secret_value(),
        http_options=types.HttpOptions(timeout=_GEMINI_TIMEOUT_MS),
    )


async def generate_reply(message: str, history: list[ChatHistoryItem] | None = None) -> str:
    contents = [
        types.Content(role=item.role, parts=[types.Part(text=item.text)])
        for item in (history or [])
    ]
    contents.append(types.Content(role="user", parts=[types.Part(text=message)]))
    try:
        response = await get_gemini_client().aio.models.generate_content(
            model=get_settings().gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=_SYSTEM_INSTRUCTION,
                temperature=0.2,
                max_output_tokens=250,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
    except GeminiConfigurationError:
        raise
    except Exception as error:
        status_code = getattr(error, "code", getattr(error, "status_code", "unknown"))
        _logger.warning(
            "Gemini request failed: model=%s error_type=%s status=%s",
            get_settings().gemini_model,
            type(error).__name__,
            status_code,
        )
        raise GeminiServiceError("Gemini request failed") from None

    answer = (response.text or "").strip()
    if not answer:
        raise GeminiServiceError("Gemini returned an empty response")
    return answer


def get_urgent_help() -> UrgentHelpResponse:
    configured_contacts = get_settings().urgent_contacts_json
    try:
        contacts = TypeAdapter(list[UrgentContact]).validate_python(json.loads(configured_contacts))
    except (json.JSONDecodeError, ValidationError) as error:
        raise GeminiConfigurationError("URGENT_CONTACTS_JSON is invalid") from error
    return UrgentHelpResponse(message=_URGENT_MESSAGE, contacts=contacts)