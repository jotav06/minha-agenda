"""Dependências do FastAPI: configuração, sessão do banco, usuário autenticado e limites."""

from collections.abc import Iterator
from datetime import timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .config import Settings
from .db import session_scope, utcnow
from .mailer import Mailer, SMTPMailer
from .models import AuthAttempt, AuthSession
from .security import token_hash

bearer_scheme = HTTPBearer(auto_error=False, description="Token retornado no login ou cadastro")


def get_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_db(request: Request) -> Iterator[Session]:
    yield from session_scope(request.app.state.sessionmaker)


def get_mailer(settings: Annotated[Settings, Depends(get_settings)]) -> Mailer:
    return SMTPMailer(settings)


SettingsDep = Annotated[Settings, Depends(get_settings)]
DbDep = Annotated[Session, Depends(get_db)]
MailerDep = Annotated[Mailer, Depends(get_mailer)]


def get_auth_session(
    db: DbDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> AuthSession:
    unauthorized = HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        detail="Sessão inválida ou expirada",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    session = db.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == token_hash(credentials.credentials),
            AuthSession.expires_at > utcnow(),
        )
    )
    if session is None:
        raise unauthorized
    return session


AuthDep = Annotated[AuthSession, Depends(get_auth_session)]


def rate_limit_auth(request: Request, db: DbDep, settings: SettingsDep) -> None:
    """Limite por IP guardado no banco, compartilhado entre workers e instâncias.

    Atrás do proxy do Render, o IP real vem do uvicorn com --proxy-headers.
    """
    ip = request.client.host if request.client else "unknown"
    now = utcnow()
    window_start = now - timedelta(seconds=settings.rate_limit_window_seconds)
    if settings.is_postgres:
        # Serializa tentativas simultâneas do mesmo IP dentro da transação.
        db.execute(select(func.pg_advisory_xact_lock(func.hashtext(ip))))
    db.execute(delete(AuthAttempt).where(AuthAttempt.attempted_at < window_start))
    attempts = db.scalar(
        select(func.count())
        .select_from(AuthAttempt)
        .where(AuthAttempt.ip == ip, AuthAttempt.attempted_at >= window_start)
    )
    if (attempts or 0) >= settings.rate_limit_attempts:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Muitas tentativas. Tente novamente mais tarde.",
            headers={"Retry-After": str(settings.rate_limit_window_seconds)},
        )
    db.add(AuthAttempt(ip=ip, attempted_at=now))
    # Grava a tentativa mesmo que a requisição termine em erro (ex.: senha errada).
    db.commit()
