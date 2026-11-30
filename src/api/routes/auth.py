from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from src.api.dependencies import AuthenticatedPrincipal, get_current_principal
from src.core.config import get_settings
from src.db.database import get_db
from src.schemas.auth import AuthResponse, LoginRequest, PublicUser, StudentRegistrationRequest
from src.security import AuthenticationConfigurationError, get_jwt_signing_key
from src.services.auth import (
    ConsentRequiredError,
    DuplicateEmailError,
    InvalidCredentialsError,
    login as login_user,
    register_student,
)

router = APIRouter(prefix="/api/v1/auth", tags=["authentication"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    request: StudentRegistrationRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    try:
        get_jwt_signing_key()
        result, token = register_student(db, request)
        _set_session_cookie(response, token, result.expires_in)
        return result
    except DuplicateEmailError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from error
    except AuthenticationConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Authentication is not configured") from error
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from error


@router.post("/login", response_model=AuthResponse)
def login(
    request: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    try:
        get_jwt_signing_key()
        result, token = login_user(db, request)
        _set_session_cookie(response, token, result.expires_in)
        return result
    except InvalidCredentialsError as error:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password") from error
    except ConsentRequiredError as error:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Active data-processing consent is required") from error
    except AuthenticationConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Authentication is not configured") from error


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    db: Session = Depends(get_db),
) -> Response:
    principal.session.revoked_at = datetime.now(timezone.utc)
    db.commit()
    settings = get_settings()
    is_production = settings.app_env == "production"
    response.delete_cookie(key="zu_session", path="/api/v1", httponly=True, samesite="none" if is_production else "lax", secure=is_production)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=PublicUser)
def me(principal: AuthenticatedPrincipal = Depends(get_current_principal)) -> PublicUser:
    return PublicUser.model_validate(principal.user)


def _set_session_cookie(response: Response, token: str, max_age: int) -> None:
    settings = get_settings()
    is_production = settings.app_env == "production"
    response.set_cookie(
        key="zu_session",
        value=token,
        max_age=max_age,
        path="/api/v1",
        secure=is_production,
        httponly=True,
        samesite="none" if is_production else "lax",
    )