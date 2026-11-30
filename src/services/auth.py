import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from src.core.config import get_settings
from src.db.models import AuditLog, ConsentRecord, User, UserSession
from src.schemas.auth import AuthResponse, LoginRequest, StudentRegistrationRequest
from src.security import create_access_token, hash_password, verify_password


class DuplicateEmailError(ValueError):
    pass


class InvalidCredentialsError(ValueError):
    pass


class ConsentRequiredError(ValueError):
    pass


def register_student(db: Session, request: StudentRegistrationRequest) -> tuple[AuthResponse, str]:
    normalized_email = str(request.email).casefold()
    existing_user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if existing_user is not None:
        raise DuplicateEmailError

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=get_settings().jwt_access_token_minutes)
    user = User(
        email=normalized_email,
        full_name=request.full_name,
        password_hash=hash_password(request.password),
        role="student",
    )
    db.add(user)
    db.flush()

    session = UserSession(id=uuid.uuid4(), user_id=user.id, expires_at=expires_at)
    db.add_all(
        [
            ConsentRecord(user_id=user.id, policy_version=get_settings().policy_version),
            session,
            AuditLog(action="auth.register", entity_type="user", entity_id=user.id),
        ]
    )
    token = create_access_token(user.id, session.id, expires_at)
    db.commit()
    db.refresh(user)

    return AuthResponse(
        expires_in=get_settings().jwt_access_token_minutes * 60,
        access_token=token,
        user=user,
    ), token


def login(db: Session, request: LoginRequest) -> tuple[AuthResponse, str]:
    normalized_email = str(request.email).casefold()
    user = db.scalar(select(User).where(func.lower(User.email) == normalized_email))
    if user is None or not verify_password(request.password, user.password_hash):
        raise InvalidCredentialsError

    if user.role == "student":
        active_consent = db.scalar(
            select(ConsentRecord).where(
                ConsentRecord.user_id == user.id,
                ConsentRecord.revoked_at.is_(None),
            )
        )
        if active_consent is None:
            raise ConsentRequiredError

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=get_settings().jwt_access_token_minutes)
    session = UserSession(id=uuid.uuid4(), user_id=user.id, expires_at=expires_at)
    db.add(session)
    db.add(AuditLog(actor_id=user.id, action="auth.login", entity_type="user", entity_id=user.id))
    token = create_access_token(user.id, session.id, expires_at)
    db.commit()

    return AuthResponse(
        expires_in=get_settings().jwt_access_token_minutes * 60,
        access_token=token,
        user=user,
    ), token