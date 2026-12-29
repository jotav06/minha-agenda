from datetime import timedelta

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import update

from app.config import Settings
from app.db import utcnow
from app.models import AuthSession
from app.security import hash_password, verify_password

from .conftest import PASSWORD, FakeMailer, register


def test_register_login_me_logout(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register", json={"email": " User@Example.com ", "password": PASSWORD}
    )
    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "user@example.com"

    login = client.post("/api/auth/login", json={"email": "user@example.com", "password": PASSWORD})
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=headers).json()["email"] == "user@example.com"

    assert client.post("/api/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/auth/me", headers=headers).status_code == 401
    # A sessão do cadastro continua válida: logout encerra só o token usado.
    first = {"Authorization": f"Bearer {body['access_token']}"}
    assert client.get("/api/auth/me", headers=first).status_code == 200


def test_requests_without_valid_token_are_rejected(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_expired_session_is_rejected(app: FastAPI, client: TestClient) -> None:
    headers = register(client)
    with app.state.engine.begin() as conn:
        conn.execute(update(AuthSession).values(expires_at=utcnow() - timedelta(seconds=1)))
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_invalid_registration_payloads(client: TestClient) -> None:
    for body in (
        {"email": "not-an-email", "password": PASSWORD},
        {"email": "a@example.com", "password": "short"},
        {"email": "a@example.com", "password": "x" * 129},
        {"email": "a@example.com"},
    ):
        assert client.post("/api/auth/register", json=body).status_code == 422, body


def test_duplicate_email_is_rejected(client: TestClient) -> None:
    register(client, "dup@example.com")
    response = client.post(
        "/api/auth/register", json={"email": "DUP@example.com", "password": PASSWORD}
    )
    assert response.status_code == 409


def test_wrong_password_and_unknown_email_look_the_same(client: TestClient) -> None:
    register(client, "known@example.com")
    wrong = client.post(
        "/api/auth/login", json={"email": "known@example.com", "password": "wrong-password-123"}
    )
    unknown = client.post(
        "/api/auth/login", json={"email": "ghost@example.com", "password": PASSWORD}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_rate_limit_blocks_after_too_many_attempts(client: TestClient, migrated: Settings) -> None:
    body = {"email": "ghost@example.com", "password": PASSWORD}
    codes = [
        client.post("/api/auth/login", json=body).status_code
        for _ in range(migrated.rate_limit_attempts)
    ]
    assert codes == [401] * migrated.rate_limit_attempts
    blocked = client.post("/api/auth/login", json=body)
    assert blocked.status_code == 429
    assert blocked.headers["retry-after"] == str(migrated.rate_limit_window_seconds)


def test_password_recovery_revokes_sessions_and_codes(
    client: TestClient, mailer: FakeMailer
) -> None:
    old = register(client, "reset@example.com")
    response = client.post("/api/auth/forgot-password", json={"email": "reset@example.com"})
    assert response.status_code == 202
    [(recipient, token)] = mailer.sent
    assert recipient == "reset@example.com"

    new_password = "replacement-long-password"
    reset = {"token": token, "password": new_password}
    assert client.post("/api/auth/reset-password", json=reset).status_code == 204
    assert client.get("/api/auth/me", headers=old).status_code == 401
    assert client.post("/api/auth/reset-password", json=reset).status_code == 400
    login = {"email": "reset@example.com", "password": new_password}
    assert client.post("/api/auth/login", json=login).status_code == 200


def test_forgot_password_does_not_reveal_accounts(client: TestClient, mailer: FakeMailer) -> None:
    register(client, "real@example.com")
    real = client.post("/api/auth/forgot-password", json={"email": "real@example.com"})
    ghost = client.post("/api/auth/forgot-password", json={"email": "ghost@example.com"})
    assert real.status_code == ghost.status_code == 202
    assert real.json() == ghost.json()
    assert [r for r, _ in mailer.sent] == ["real@example.com"]


def test_password_hashing() -> None:
    hashed = hash_password("another-long-password", iterations=1_000)
    assert "another-long-password" not in hashed
    assert hashed.startswith("pbkdf2_sha256$1000$")
    assert verify_password("another-long-password", hashed)
    assert not verify_password("wrong-password", hashed)
    assert not verify_password("anything", "formato-invalido")
