from collections.abc import Iterator

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.deps import get_db


def test_health(client: TestClient) -> None:
    assert client.get("/api/health").json() == {"status": "ok"}


def test_database_health_is_read_only_check(client: TestClient) -> None:
    response = client.get("/api/health/db")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_failure_hides_details(app: FastAPI, client: TestClient) -> None:
    class BrokenSession:
        def execute(self, *_: object) -> None:
            raise RuntimeError("sensitive-db-credentials")

    def broken_db() -> Iterator[BrokenSession]:
        yield BrokenSession()

    app.dependency_overrides[get_db] = broken_db
    response = client.get("/api/health/db")
    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "unavailable"}
    assert "sensitive" not in response.text


def test_openapi_docs_are_published(client: TestClient) -> None:
    assert client.get("/docs").status_code == 200
    paths = client.get("/openapi.json").json()["paths"]
    assert {"/api/auth/login", "/api/sync/{collection}/{item_id}"} <= paths.keys()


def test_cors_allows_only_configured_origin(client: TestClient) -> None:
    preflight = {
        "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "authorization",
    }
    allowed = client.options(
        "/api/sync/records/x", headers={"Origin": "http://localhost:5173", **preflight}
    )
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-credentials" not in allowed.headers
    denied = client.options(
        "/api/sync/records/x", headers={"Origin": "https://evil.example", **preflight}
    )
    assert "access-control-allow-origin" not in denied.headers
