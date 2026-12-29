"""Modelos do banco (SQLAlchemy 2.0)."""

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, BigInteger, CheckConstraint, ForeignKey, Index, String, false
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, UTCDateTime, utcnow

COLLECTIONS = ("records", "settings")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    # Contador de alterações do usuário. Cada gravação o incrementa na mesma transação,
    # o que também bloqueia a linha: as gravações de um usuário ficam em fila e a ordem
    # dos números é a ordem de commit, sem lacunas que um pull incremental pularia.
    change_seq: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0")


class AuthSession(Base):
    """Sessão revogável. Só o hash SHA-256 do token é armazenado."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime())

    user: Mapped[User] = relationship(lazy="joined")


class PasswordReset(Base):
    __tablename__ = "password_resets"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime())


class AuthAttempt(Base):
    """Tentativas de autenticação por IP, para limitar abuso entre workers e instâncias."""

    __tablename__ = "auth_attempts"
    __table_args__ = (Index("ix_auth_attempts_ip_time", "ip", "attempted_at"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    ip: Mapped[str] = mapped_column(String(64))
    attempted_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)


class Item(Base):
    """Cópia de um registro ou configuração do IndexedDB, com revisão otimista.

    Exclusões viram marcas (`deleted`), para que os outros aparelhos fiquem sabendo.
    """

    __tablename__ = "items"
    __table_args__ = (
        CheckConstraint("collection IN ('records', 'settings')", name="collection_valid"),
        Index("ix_items_user_collection_seq", "user_id", "collection", "seq"),
    )

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    collection: Mapped[str] = mapped_column(String(16), primary_key=True)
    item_id: Mapped[str] = mapped_column(String(160), primary_key=True)
    payload: Mapped[dict[str, Any]] = mapped_column(JSON().with_variant(JSONB(), "postgresql"))
    revision: Mapped[int] = mapped_column(default=1)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    deleted: Mapped[bool] = mapped_column(default=False, server_default=false())
    # Valor de users.change_seq na última gravação: o cursor do pull incremental.
    seq: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0")
