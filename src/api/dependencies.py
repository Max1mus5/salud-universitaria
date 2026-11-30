from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from src.db.database import get_db
from src.db.models import User, UserSession
from src.security import (
    AuthenticationConfigurationError,
    InvalidAccessTokenError,
    decode_access_token,
)

_bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedPrincipal:
    user: User
    session: UserSession


def get_current_principal(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> AuthenticatedPrincipal:
    token = credentials.credentials if credentials is not None else request.cookies.get("zu_session")
    if token is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Autenticación requerida")

    try:
        claims = decode_access_token(token)
    except AuthenticationConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Autenticación no configurada") from error
    except InvalidAccessTokenError as error:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token de acceso inválido o expirado") from error

    session = db.get(UserSession, claims.session_id)
    now = datetime.now(timezone.utc)
    if (
        session is None
        or session.user_id != claims.user_id
        or session.revoked_at is not None
        or session.expires_at <= now
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token de acceso inválido o expirado")

    user = db.get(User, claims.user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token de acceso inválido o expirado")
    return AuthenticatedPrincipal(user=user, session=session)


def require_student(
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> AuthenticatedPrincipal:
    if principal.user.role != "student":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere acceso de estudiante")
    return principal


def require_coordinator(
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> AuthenticatedPrincipal:
    if principal.user.role != "coordinator":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere acceso de coordinador")
    return principal