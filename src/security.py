from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError

from src.core.config import get_settings

_password_hasher = PasswordHasher()


class AuthenticationConfigurationError(RuntimeError):
    pass


class InvalidAccessTokenError(ValueError):
    pass


@dataclass(frozen=True)
class AccessTokenClaims:
    user_id: UUID
    session_id: UUID


def get_jwt_signing_key() -> str:
    configured_key = get_settings().jwt_secret_key
    if configured_key is None:
        raise AuthenticationConfigurationError("JWT_SECRET_KEY is not configured")

    key = configured_key.get_secret_value()
    if len(key.encode("utf-8")) < 32:
        raise AuthenticationConfigurationError("JWT_SECRET_KEY must contain at least 32 bytes")
    return key


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _password_hasher.verify(password_hash, password)
    except VerificationError:
        return False


def create_access_token(user_id: UUID, session_id: UUID, expires_at: datetime) -> str:
    return jwt.encode(
        {"sub": str(user_id), "sid": str(session_id), "exp": expires_at},
        get_jwt_signing_key(),
        algorithm="HS256",
    )


def decode_access_token(token: str) -> AccessTokenClaims:
    try:
        payload = jwt.decode(
            token,
            get_jwt_signing_key(),
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "sid"]},
        )
        return AccessTokenClaims(
            user_id=UUID(payload["sub"]),
            session_id=UUID(payload["sid"]),
        )
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError) as error:
        raise InvalidAccessTokenError("Invalid access token") from error