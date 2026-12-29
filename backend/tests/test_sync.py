from typing import Any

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
    assert duplicate.json()["current"] == {"revision": 1, "data": item("v1"), "deleted": False}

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


BATCH = "/api/sync/records"


def change(
    item_id: str, base: int, notes: str | None = "", deleted: bool = False
) -> dict[str, object]:
    body: dict[str, object] = {"id": item_id, "base_revision": base}
    if deleted:
        body["deleted"] = True
    else:
        body["data"] = {"id": item_id, "type": "workout", "notes": notes}
    return body


def pull(
    client: TestClient, headers: dict[str, str], after: int = 0, limit: int = 500
) -> dict[str, Any]:
    response = client.get(BATCH, params={"after": after, "limit": limit}, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()  # type: ignore[no-any-return]


def test_batch_saves_each_change_and_reports_conflicts(client: TestClient) -> None:
    headers = register(client)
    first = client.post(BATCH, json={"changes": [change("a", 0), change("b", 0)]}, headers=headers)
    assert [r["status"] for r in first.json()["results"]] == ["saved", "saved"]

    # "b" desatualizado não impede "a" nem "c".
    second = client.post(
        BATCH,
        json={"changes": [change("a", 1, "v2"), change("b", 0, "velho"), change("c", 0)]},
        headers=headers,
    ).json()["results"]
    assert second[0] == {"id": "a", "status": "saved", "revision": 2, "seq": second[0]["seq"]}
    assert second[1]["status"] == "conflict"
    assert second[1]["current"]["revision"] == 1
    assert second[2]["status"] == "saved"
    assert len(pull(client, headers)["items"]) == 3


def test_pull_is_incremental_and_paginated(client: TestClient) -> None:
    headers = register(client)
    client.post(BATCH, json={"changes": [change(i, 0) for i in "abcde"]}, headers=headers)

    page = pull(client, headers, limit=2)
    assert [i["id"] for i in page["items"]] == ["a", "b"]
    assert page["has_more"] is True
    seen = [i["id"] for i in page["items"]]
    while page["has_more"]:
        page = pull(client, headers, after=page["next_after"], limit=2)
        seen += [i["id"] for i in page["items"]]
    assert seen == list("abcde")

    # Depois do cursor, só chega o que mudou.
    cursor = page["next_after"]
    assert pull(client, headers, after=cursor)["items"] == []
    client.post(BATCH, json={"changes": [change("c", 1, "nova")]}, headers=headers)
    [changed] = pull(client, headers, after=cursor)["items"]
    assert changed["id"] == "c"
    assert changed["data"]["notes"] == "nova"
    assert changed["seq"] > cursor


def test_deletion_leaves_a_tombstone_that_can_be_revived(client: TestClient) -> None:
    headers = register(client)
    client.post(BATCH, json={"changes": [change("a", 0)]}, headers=headers)
    cursor = pull(client, headers)["next_after"]

    [deleted] = client.post(
        BATCH, json={"changes": [change("a", 1, deleted=True)]}, headers=headers
    ).json()["results"]
    assert deleted["revision"] == 2
    [tombstone] = pull(client, headers, after=cursor)["items"]
    assert tombstone["deleted"] is True
    assert tombstone["data"] == {"id": "a"}

    # Criar de novo com base 0 conflita e mostra a marca; com a revisão dela, revive.
    [stale] = client.post(BATCH, json={"changes": [change("a", 0)]}, headers=headers).json()[
        "results"
    ]
    assert stale["current"] == {"revision": 2, "data": {"id": "a"}, "deleted": True}
    [revived] = client.post(
        BATCH, json={"changes": [change("a", 2, "de volta")]}, headers=headers
    ).json()["results"]
    assert revived["revision"] == 3
    assert pull(client, headers)["items"][0]["deleted"] is False


def test_deleting_unknown_item_is_a_conflict(client: TestClient) -> None:
    headers = register(client)
    [result] = client.post(
        BATCH, json={"changes": [change("x", 1, deleted=True)]}, headers=headers
    ).json()["results"]
    assert result == {"id": "x", "status": "conflict", "current": None}


def test_invalid_batches(client: TestClient) -> None:
    headers = register(client)
    both = {**change("a", 0), "deleted": True}
    cases = [
        {"changes": []},
        {"changes": [change(str(i), 0) for i in range(101)]},
        {"changes": [change("a", 0), change("a", 0)]},
        {"changes": [both]},
        {"changes": [{"id": "a", "base_revision": 0}]},
        {"changes": [{**change("a", 0), "data": {"id": "outro"}}]},
    ]
    for body in cases:
        assert client.post(BATCH, json=body, headers=headers).status_code == 422, body
    too_big = {**change("a", 0), "data": {"id": "a", "notes": "x" * 70_000}}
    assert client.post(BATCH, json={"changes": [too_big]}, headers=headers).status_code == 413
    # Nada foi gravado por lotes inválidos.
    assert pull(client, headers)["items"] == []
    assert client.post(BATCH, json={"changes": [change("a", 0)]}).status_code == 401
