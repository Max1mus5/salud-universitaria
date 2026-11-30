from collections.abc import Generator
from functools import lru_cache

from fastapi import HTTPException, status
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from src.core.config import get_settings


class DatabaseConfigurationError(RuntimeError):
    pass


def get_database_url() -> str:
    configured_url = get_settings().database_url
    if configured_url is None:
        raise DatabaseConfigurationError("DATABASE_URL is not configured")

    raw_url = configured_url.get_secret_value()
    try:
        url = make_url(raw_url)
    except Exception as error:
        raise DatabaseConfigurationError("DATABASE_URL is invalid") from error

    if url.drivername not in {"postgresql", "postgresql+psycopg"}:
        raise DatabaseConfigurationError("Only PostgreSQL with psycopg is supported")
    sslmode = url.query.get("sslmode", "").casefold()
    if sslmode not in {"require", "verify-full"}:
        raise DatabaseConfigurationError(
            "PostgreSQL requires sslmode=require or sslmode=verify-full"
        )

    query = {**url.query}
    return url.set(
        drivername="postgresql+psycopg",
        query=query,
    ).render_as_string(hide_password=False)


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    return create_engine(
        get_database_url(),
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
    )


def get_db() -> Generator[Session, None, None]:
    try:
        factory = sessionmaker(bind=get_engine(), expire_on_commit=False)
    except DatabaseConfigurationError as error:
        detail = str(error)
        if detail == "DATABASE_URL is not configured":
            detail = "Set DATABASE_URL in the project root .env file."
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        ) from error
    with factory() as session:
        yield session


def check_database_connection() -> None:
    with get_engine().connect() as connection:
        connection.execute(text("SELECT 1"))