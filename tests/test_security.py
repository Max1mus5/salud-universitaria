from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

from pydantic import SecretStr

from src import security


def test_password_hash_is_not_plaintext_and_verifies() -> None:
    password = "sample-password"
    password_hash = security.hash_password(password)

    assert password_hash != password
    assert security.verify_password(password, password_hash)
    assert not security.verify_password("wrong-password", password_hash)


def test_access_token_contains_user_and_session_claims(monkeypatch) -> None:
    monkeypatch.setattr(
        security,
        "get_settings",
        lambda: SimpleNamespace(jwt_secret_key=SecretStr("x" * 32)),
    )
    user_id = uuid4()
    session_id = uuid4()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    token = security.create_access_token(user_id, session_id, expires_at)
    claims = security.decode_access_token(token)

    assert claims.user_id == user_id
    assert claims.session_id == session_id