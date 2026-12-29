"""Contratos de entrada e saída da API (Pydantic)."""

from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StrictInt,
    field_validator,
    model_validator,
)

Collection = Literal["records", "settings"]
Password = Annotated[str, Field(min_length=12, max_length=128)]


class Credentials(BaseModel):
    email: EmailStr = Field(max_length=254)
    password: Password

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ForgotPassword(BaseModel):
    email: EmailStr = Field(max_length=254)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ResetPassword(BaseModel):
    token: Annotated[str, Field(min_length=20, max_length=256)]
    password: Password


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"  # noqa: S105 (tipo do token, não um segredo)
    expires_at: datetime
    user: UserOut


class Message(BaseModel):
    message: str


class HealthOut(BaseModel):
    status: Literal["ok", "error"]
    database: Literal["connected", "unavailable"] | None = None


class SyncItem(BaseModel):
    id: str
    data: dict[str, Any]
    revision: int
    deleted: bool
    seq: int
    updated_at: datetime


class SyncList(BaseModel):
    items: list[SyncItem]
    # Passe como `after` na próxima chamada; `has_more` indica que há outra página.
    next_after: int
    has_more: bool


class SyncPush(BaseModel):
    # StrictInt: rejeita true/false e "1", que o Python trataria como inteiros.
    base_revision: Annotated[StrictInt, Field(ge=0)]
    data: dict[str, Any]


class SyncSaved(BaseModel):
    id: str
    revision: int
    seq: int
    updated_at: datetime


class RemoteVersion(BaseModel):
    revision: int
    data: dict[str, Any]
    deleted: bool


class Conflict(BaseModel):
    detail: str = "Conflito de revisão"
    current: RemoteVersion | None


class BatchChange(BaseModel):
    id: Annotated[str, Field(min_length=1, max_length=160)]
    base_revision: Annotated[StrictInt, Field(ge=0)]
    # Sem `data` e com `deleted`, o item é marcado como excluído.
    data: dict[str, Any] | None = None
    deleted: bool = False

    @model_validator(mode="after")
    def data_unless_deleted(self) -> "BatchChange":
        if self.deleted == (self.data is not None):
            raise ValueError("envie `data` para gravar ou `deleted: true` para excluir")
        return self


class BatchPush(BaseModel):
    changes: Annotated[list[BatchChange], Field(min_length=1, max_length=100)]


class BatchSaved(BaseModel):
    id: str
    status: Literal["saved"] = "saved"
    revision: int
    seq: int


class BatchConflict(BaseModel):
    id: str
    status: Literal["conflict"] = "conflict"
    current: RemoteVersion | None


class BatchResult(BaseModel):
    results: list[BatchSaved | BatchConflict]
