"""Fixtures: a suíte roda em SQLite por padrão e em PostgreSQL com TEST_DATABASE_URL."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.config import Settings
from app.db import Base
from app.deps import get_mailer
from app.main import create_app

BACKEND = Path(__file__).resolve().parents[1]
ORIGIN = "http://localhost:5173"
PASSWORD = "long-test-password"


class FakeMailer:
    def __init__(self) -> None:
        self.sent: list[tuple[str, str]] = []

    def send_password_reset(self, recipient: str, token: str) -> None:
        self.sent.append((recipient, token))


def alembic_config(url: str) -> Config:
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    cfg.attributes["configure_logger"] = False
    return cfg


@pytest.fixture(scope="session")
def settings(tmp_path_factory: pytest.TempPathFactory) -> Settings:
    url = os.getenv("TEST_DATABASE_URL") or (
        f"sqlite:///{tmp_path_factory.mktemp('db') / 'test.sqlite3'}"
    )
    return Settings(database_url=url, allowed_origins=[ORIGIN], _env_file=None)


@pytest.fixture(scope="session")
def migrated(settings: Settings) -> Settings:
    cfg = alembic_config(settings.database_url)
    command.downgrade(cfg, "base")  # banco de teste descartável: começa sempre vazio
    command.upgrade(cfg, "head")
    return settings


@pytest.fixture
def mailer() -> FakeMailer:
    return FakeMailer()


@pytest.fixture
def app(migrated: Settings, mailer: FakeMailer) -> Iterator[FastAPI]:
    application = create_app(migrated)
    application.dependency_overrides[get_mailer] = lambda: mailer
    yield application
    with application.state.engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(delete(table))
    application.state.engine.dispose()


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


def register(client: TestClient, email: str = "user@example.com") -> dict[str, str]:
    response = client.post("/api/auth/register", json={"email": email, "password": PASSWORD})
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
