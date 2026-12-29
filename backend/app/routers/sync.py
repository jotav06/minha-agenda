"""Sincronização com controle de revisão otimista.

Cada item tem uma revisão. O cliente envia a revisão em que se baseou; se o servidor já
estiver em outra, responde 409 com a versão atual e nada é sobrescrito.
"""

import json
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, status
from fastapi.responses import JSONResponse
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from ..db import utcnow
from ..deps import AuthDep, DbDep, SettingsDep
from ..models import Item
from ..schemas import Collection, Conflict, RemoteVersion, SyncItem, SyncList, SyncPush, SyncSaved

router = APIRouter(prefix="/api/sync", tags=["sincronização"])
ItemId = Annotated[str, Path(min_length=1, max_length=160)]


@router.get("/{collection}", response_model=SyncList)
def pull(collection: Collection, session: AuthDep, db: DbDep) -> SyncList:
    rows = db.scalars(
        select(Item)
        .where(Item.user_id == session.user_id, Item.collection == collection)
        .order_by(Item.item_id)
    )
    return SyncList(
        items=[
            SyncItem(id=r.item_id, data=r.payload, revision=r.revision, updated_at=r.updated_at)
            for r in rows
        ]
    )


def conflict(current: Item | None) -> JSONResponse:
    body = Conflict(
        current=RemoteVersion(revision=current.revision, data=current.payload) if current else None
    )
    return JSONResponse(status_code=status.HTTP_409_CONFLICT, content=body.model_dump(mode="json"))


@router.put(
    "/{collection}/{item_id}",
    response_model=SyncSaved,
    responses={409: {"model": Conflict, "description": "O servidor tem outra revisão"}},
)
def push(
    collection: Collection,
    item_id: ItemId,
    body: SyncPush,
    session: AuthDep,
    db: DbDep,
    settings: SettingsDep,
) -> SyncSaved | JSONResponse:
    if len(json.dumps(body.data, ensure_ascii=False).encode()) > settings.max_item_bytes:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail="Item muito grande")
    key_field = "id" if collection == "records" else "key"
    if body.data.get(key_field) != item_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"data.{key_field} precisa ser igual ao ID da URL",
        )

    key = (Item.user_id == session.user_id, Item.collection == collection, Item.item_id == item_id)
    now = utcnow()

    if body.base_revision == 0:
        # Primeira gravação. Se outra chegar antes, a chave primária recusa e vira 409.
        db.add(
            Item(
                user_id=session.user_id,
                collection=collection,
                item_id=item_id,
                payload=body.data,
                revision=1,
                updated_at=now,
            )
        )
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            return conflict(db.scalar(select(Item).where(*key)))
        return SyncSaved(id=item_id, revision=1, updated_at=now)

    # Atualização condicional: só grava se a revisão ainda for a que o cliente conhece.
    new_revision = body.base_revision + 1
    result = db.execute(
        update(Item)
        .where(*key, Item.revision == body.base_revision)
        .values(payload=body.data, revision=new_revision, updated_at=now)
    )
    if result.rowcount != 1:  # type: ignore[attr-defined]
        return conflict(db.scalar(select(Item).where(*key)))
    return SyncSaved(id=item_id, revision=new_revision, updated_at=now)
