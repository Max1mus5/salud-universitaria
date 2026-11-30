from fastapi import APIRouter, Depends, HTTPException, status

from src.api.dependencies import AuthenticatedPrincipal, get_current_principal
from src.schemas.chatbot import ChatMessageRequest, ChatMessageResponse, UrgentHelpResponse
from src.services.chatbot import (
    GeminiConfigurationError,
    GeminiServiceError,
    generate_reply,
    get_urgent_help,
)

router = APIRouter(prefix="/api/v1/chatbot", tags=["chatbot"])


@router.post("/message", response_model=ChatMessageResponse)
async def message(
    request: ChatMessageRequest,
    _principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> ChatMessageResponse:
    try:
        return ChatMessageResponse(
            response=await generate_reply(request.message.strip(), request.history)
        )
    except GeminiConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Chatbot no configurado") from error
    except GeminiServiceError as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Chatbot temporalmente no disponible") from error


@router.get("/urgent-help", response_model=UrgentHelpResponse)
def urgent_help(
    _principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> UrgentHelpResponse:
    try:
        return get_urgent_help()
    except GeminiConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Contactos de ayuda urgente no configurados") from error