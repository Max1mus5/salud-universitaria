from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: str = "development"
    database_url: SecretStr | None = None
    test_database_url: SecretStr | None = None
    jwt_secret_key: SecretStr | None = None
    jwt_access_token_minutes: int = 30
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-3.5-flash"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    policy_version: str = "draft-2"
    urgent_contacts_json: str = "[]"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()