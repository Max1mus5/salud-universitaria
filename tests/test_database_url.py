from types import SimpleNamespace

import pytest
from pydantic import SecretStr
from sqlalchemy.engine import make_url

from src.db import database


def test_neon_require_url_preserves_tls_and_channel_binding(monkeypatch) -> None:
    monkeypatch.setattr(
        database,
        "get_settings",
        lambda: SimpleNamespace(
            database_url=SecretStr(
                "postgresql://test_user:placeholder@pooler.neon.tech/testdb"
                "?sslmode=require&channel_binding=require"
            )
        ),
    )

    normalized = make_url(database.get_database_url())

    assert normalized.drivername == "postgresql+psycopg"
    assert normalized.query["sslmode"] == "require"
    assert normalized.query["channel_binding"] == "require"


def test_database_url_rejects_disabled_tls(monkeypatch) -> None:
    monkeypatch.setattr(
        database,
        "get_settings",
        lambda: SimpleNamespace(
            database_url=SecretStr(
                "postgresql://test_user:placeholder@localhost/testdb?sslmode=disable"
            )
        ),
    )

    with pytest.raises(database.DatabaseConfigurationError, match="sslmode"):
        database.get_database_url()