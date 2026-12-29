from fastapi.testclient import TestClient

from .conftest import register

URL = "/api/sync/records/workout-1"


def item(notes: str = "") -> dict[str, object]:
    return {"id": "workout-1", "type": "workout", "notes": notes}


def test_create_update_and_conflict(client: TestClient) -> None:
    headers = register(client)
    first = client.put(URL, json={"base_revision": 0, "data": item("v1")}, headers=headers)
    assert first.status_code == 200
    assert first.json()["revision"] == 1

    # Outro aparelho tenta criar o mesmo item: conflito com a versão do servidor.
    duplicate = client.put(URL, json={"base_revision": 0, "data": item("outro")}, headers=headers)
    assert duplicate.status_code == 409
    assert duplicate.json()["current"] == {"revision": 1, "data": item("v1")}

    second = client.put(URL, json={"base_revision": 1, "data": item("v2")}, headers=headers)
    assert second.json()["revision"] == 2

    stale = client.put(URL, json={"base_revision": 1, "data": item("antigo")}, headers=headers)
    assert stale.status_code == 409
    assert stale.json()["current"]["data"]["notes"] == "v2"

    [saved] = client.get("/api/sync/records", headers=headers).json()["items"]
    assert saved["revision"] == 2
    assert saved["data"]["notes"] == "v2"


def test_update_of_missing_item_conflicts_without_creating(client: TestClient) -> None:
    headers = register(client)
    response = client.put(URL, json={"base_revision": 3, "data": item()}, headers=headers)
    assert response.status_code == 409
    assert response.json()["current"] is None
    assert client.get("/api/sync/records", headers=headers).json()["items"] == []


def test_settings_are_keyed_by_key(client: TestClient) -> None:
    headers = register(client)
    url = "/api/sync/settings/goals"
    for revision, workouts in ((0, 5), (1, 4)):
        body = {
            "base_revision": revision,
            "data": {"key": "goals", "value": {"workouts": workouts}},
        }
        assert client.put(url, json=body, headers=headers).json()["revision"] == revision + 1
    [goals] = client.get("/api/sync/settings", headers=headers).json()["items"]
    assert goals["data"]["value"]["workouts"] == 4


def test_users_cannot_see_or_change_each_others_items(client: TestClient) -> None:
    alice, bob = register(client, "alice@example.com"), register(client, "bob@example.com")
    body = {"base_revision": 0, "data": item("da alice")}
    assert client.put(URL, json=body, headers=alice).status_code == 200
    assert client.get("/api/sync/records", headers=bob).json()["items"] == []
    # O mesmo ID para outro usuário é outro item.
    assert (
        client.put(URL, json={"base_revision": 0, "data": item("do bob")}, headers=bob).status_code
        == 200
    )
    [mine] = client.get("/api/sync/records", headers=alice).json()["items"]
    assert mine["data"]["notes"] == "da alice"


def test_invalid_payloads(client: TestClient) -> None:
    headers = register(client)
    cases = [
        ({"base_revision": 0, "data": {"id": "other"}}, 422),
        ({"base_revision": -1, "data": item()}, 422),
        ({"base_revision": True, "data": item()}, 422),
        ({"base_revision": "0", "data": item()}, 422),
        ({"data": item()}, 422),
        ({"base_revision": 0, "data": {**item(), "notes": "x" * 70_000}}, 413),
    ]
    for body, expected in cases:
        assert client.put(URL, json=body, headers=headers).status_code == expected, body
    assert client.get("/api/sync/not-real", headers=headers).status_code == 422


def test_sync_requires_authentication(client: TestClient) -> None:
    assert client.get("/api/sync/records").status_code == 401
    assert client.put(URL, json={"base_revision": 0, "data": item()}).status_code == 401
