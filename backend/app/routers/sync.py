"""Sincronização com controle de revisão otimista.

Cada item tem uma revisão. O cliente envia a revisão em que se baseou; se o servidor já
estiver em outra, a resposta é um conflito com a versão atual e nada é sobrescrito.

Cada gravação recebe um número crescente por usuário (`seq`). O aparelho guarda o maior
número que já viu e pede só o que veio depois (`GET ?after=`). Exclusões ficam como marcas,
para que os outros aparelhos também apaguem o item.
"""

import json
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Path, Query, status
from fastapi.responses import JSONResponse
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..config import Settings
from ..db import utcnow
from ..deps import AuthDep, DbDep, SettingsDep
from ..models import Item, User
from ..schemas import (
    BatchConflict,
    BatchPush,
    BatchResult,
    BatchSaved,
    Collection,
    Conflict,
    RemoteVersion,
    SyncItem,
    SyncList,
    SyncPush,
    SyncSaved,
)

router = APIRouter(prefix="/api/sync", tags=["sincronização"])
ItemId = Annotated[str, Path(min_length=1, max_length=160)]


@router.get("/{collection}", response_model=SyncList)
def pull(
    collection: Collection,
    session: AuthDep,
    db: DbDep,
    after: Annotated[int, Query(ge=0, description="Último `seq` já recebido")] = 0,
    limit: Annotated[int, Query(ge=1, le=1000)] = 500,
) -> SyncList:
    rows = list(
        db.scalars(
            select(Item)
            .where(
                Item.user_id == session.user_id,
                Item.collection == collection,
                Item.seq > after,
            )
            .order_by(Item.seq)
            .limit(limit + 1)
        )
    )
    has_more = len(rows) > limit
    rows = rows[:limit]
    return SyncList(
        items=[
            SyncItem(
                id=r.item_id,
                data=r.payload,
                revision=r.revision,
                deleted=r.deleted,
                seq=r.seq,
                updated_at=r.updated_at,
            )
            for r in rows
        ],
        next_after=rows[-1].seq if rows else after,
        has_more=has_more,
    )


def next_seq(db: Session, user_id: str) -> int:
    """Incrementa o contador do usuário.

    O UPDATE bloqueia a linha do usuário até o commit (no SQLite, o banco inteiro). Por isso
    a primeira chamada vem antes de qualquer leitura: as gravações de um mesmo usuário são
    feitas uma de cada vez, e a ordem dos `seq` é a ordem em que viram visíveis.
    """
    value = db.execute(
        update(User)
        .where(User.id == user_id)
        .values(change_seq=User.change_seq + 1)
        .returning(User.change_seq)
    ).scalar_one()
    return int(value)


def check_payload(collection: str, item_id: str, data: dict[str, Any], settings: Settings) -> None:
    if len(json.dumps(data, ensure_ascii=False).encode()) > settings.max_item_bytes:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, detail="Item muito grande")
    key_field = "id" if collection == "records" else "key"
    if data.get(key_field) != item_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"data.{key_field} precisa ser igual ao ID",
        )


@dataclass
class Saved:
    revision: int
    seq: int
    updated_at: datetime


def remote(item: Item | None) -> RemoteVersion | None:
    if item is None:
        return None
    return RemoteVersion(revision=item.revision, data=item.payload, deleted=item.deleted)


def apply_change(
    db: Session,
    user_id: str,
    collection: str,
    item_id: str,
    base_revision: int,
    data: dict[str, Any] | None,
) -> Saved | RemoteVersion | None:
    """Grava ou exclui (`data=None`) um item. Em conflito, devolve a versão do servidor
    (ou `None`, se o item não existe). Chame `next_seq` antes, para bloquear o usuário."""
    current = db.scalar(
        select(Item).where(
            Item.user_id == user_id, Item.collection == collection, Item.item_id == item_id
        )
    )
    if current is None:
        # Criar exige base 0. Excluir o que o servidor nunca teve não faz sentido.
        if base_revision != 0 or data is None:
            return None
        seq, now = next_seq(db, user_id), utcnow()
        db.add(
            Item(
                user_id=user_id,
                collection=collection,
                item_id=item_id,
                payload=data,
                revision=1,
                deleted=False,
                seq=seq,
                updated_at=now,
            )
        )
        return Saved(revision=1, seq=seq, updated_at=now)

    if current.revision != base_revision:
        return remote(current)

    seq = next_seq(db, user_id)
    key_field = "id" if collection == "records" else "key"
    current.payload = data if data is not None else {key_field: item_id}
    current.deleted = data is None
    current.revision += 1
    current.seq = seq
    current.updated_at = utcnow()
    return Saved(revision=current.revision, seq=seq, updated_at=current.updated_at)


def conflict_response(current: RemoteVersion | None) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content=Conflict(current=current).model_dump(mode="json"),
    )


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
    check_payload(collection, item_id, body.data, settings)
    next_seq(db, session.user_id)
    result = apply_change(db, session.user_id, collection, item_id, body.base_revision, body.data)
    if not isinstance(result, Saved):
        return conflict_response(result)
    return SyncSaved(
        id=item_id, revision=result.revision, seq=result.seq, updated_at=result.updated_at
    )


@router.post("/{collection}", response_model=BatchResult)
def push_batch(
    collection: Collection,
    body: BatchPush,
    session: AuthDep,
    db: DbDep,
    settings: SettingsDep,
) -> BatchResult:
    """Até 100 gravações ou exclusões numa transação. Cada uma tem seu resultado: um
    conflito não impede as outras."""
    if len({c.id for c in body.changes}) != len(body.changes):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail="IDs repetidos")
    for change in body.changes:
        if change.data is not None:
            check_payload(collection, change.id, change.data, settings)

    next_seq(db, session.user_id)
    results: list[BatchSaved | BatchConflict] = []
    for change in body.changes:
        result = apply_change(
            db, session.user_id, collection, change.id, change.base_revision, change.data
        )
        if isinstance(result, Saved):
            results.append(BatchSaved(id=change.id, revision=result.revision, seq=result.seq))
        else:
            results.append(BatchConflict(id=change.id, current=result))
    return BatchResult(results=results)
