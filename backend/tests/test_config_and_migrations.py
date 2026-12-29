import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from fastapi import FastAPI

import app.models  # noqa: F401 (registra as tabelas)
from app.config import Settings
from app.db import Base


def test_database_url_gets_psycopg_driver() -> None:
    for raw in ("postgres://u:p@host/db", "postgresql://u:p@host/db?sslmode=require"):
        url = Settings(database_url=raw, _env_file=None).database_url
        assert url.startswith("postgresql+psycopg://u:p@host/db")


def test_allowed_origins_from_comma_separated_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(
        "AGENDA_ALLOWED_ORIGINS", "https://jotav06.github.io/, http://localhost:5173"
    )
    assert Settings(_env_file=None).allowed_origins == [
        "https://jotav06.github.io",
        "http://localhost:5173",
    ]


def test_migrations_match_models(app: FastAPI) -> None:
    with app.state.engine.connect() as conn:
        diff = compare_metadata(
            MigrationContext.configure(conn, opts={"compare_type": True}), Base.metadata
        )
    assert diff == []
