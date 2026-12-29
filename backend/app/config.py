"""Configuração da API, lida de variáveis de ambiente (prefixo AGENDA_) ou de backend/.env."""

from functools import lru_cache
from typing import Annotated

from pydantic import AliasChoices, Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="AGENDA_", env_file=".env", extra="ignore", populate_by_name=True
    )

    # Aceita DATABASE_URL (padrão do Render/Neon) ou AGENDA_DATABASE_URL.
    database_url: str = Field(
        default="sqlite:///./agenda.sqlite3",
        validation_alias=AliasChoices("DATABASE_URL", "AGENDA_DATABASE_URL"),
    )
    # Lista separada por vírgulas, ex.: https://jotav06.github.io,http://localhost:5173
    allowed_origins: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://localhost:8000",
    ]

    session_ttl_seconds: int = 60 * 60 * 24 * 14
    password_reset_ttl_seconds: int = 15 * 60
    rate_limit_attempts: int = 12
    rate_limit_window_seconds: int = 15 * 60
    max_item_bytes: int = 64 * 1024

    frontend_url: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_from: str = ""
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip().rstrip("/") for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("database_url")
    @classmethod
    def use_psycopg_driver(cls, value: str) -> str:
        # Neon e Render entregam postgres:// ou postgresql://; o SQLAlchemy precisa do driver.
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value.removeprefix(prefix)
        return value

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()
