import uuid
from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from ..db import utcnow
from ..deps import AuthDep, DbDep, MailerDep, SettingsDep, rate_limit_auth
from ..models import AuthSession, PasswordReset, User
from ..schemas import Credentials, ForgotPassword, Message, ResetPassword, TokenOut, UserOut
from ..security import (
    burn_password_check,
    hash_password,
    new_token,
    token_hash,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["autenticação"])
limited = [Depends(rate_limit_auth)]


def issue_token(db: DbDep, settings: SettingsDep, user: User) -> TokenOut:
    token = new_token()
    expires_at = utcnow() + timedelta(seconds=settings.session_ttl_seconds)
    db.add(AuthSession(token_hash=token_hash(token), user_id=user.id, expires_at=expires_at))
    return TokenOut(access_token=token, expires_at=expires_at, user=UserOut.model_validate(user))


@router.post(
    "/register",
    response_model=TokenOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=limited,
    responses={409: {"description": "E-mail já cadastrado"}},
)
def register(body: Credentials, db: DbDep, settings: SettingsDep) -> TokenOut:
    user = User(id=str(uuid.uuid4()), email=body.email, password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Não foi possível cadastrar esta conta"
        ) from None
    return issue_token(db, settings, user)


@router.post(
    "/login",
    response_model=TokenOut,
    dependencies=limited,
    responses={401: {"description": "Credenciais inválidas"}},
)
def login(body: Credentials, db: DbDep, settings: SettingsDep) -> TokenOut:
    user = db.scalar(select(User).where(User.email == body.email))
    if user is None:
        burn_password_check(body.password)
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Credenciais inválidas")
    return issue_token(db, settings, user)


@router.get("/me", response_model=UserOut)
def me(session: AuthDep) -> UserOut:
    return UserOut.model_validate(session.user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(session: AuthDep, db: DbDep) -> None:
    db.execute(delete(AuthSession).where(AuthSession.token_hash == session.token_hash))


@router.post(
    "/forgot-password",
    response_model=Message,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=limited,
)
def forgot_password(
    body: ForgotPassword,
    db: DbDep,
    settings: SettingsDep,
    mailer: MailerDep,
    background: BackgroundTasks,
) -> Message:
    user = db.scalar(select(User).where(User.email == body.email))
    if user is not None:
        token = new_token(32)
        expires_at = utcnow() + timedelta(seconds=settings.password_reset_ttl_seconds)
        db.add(PasswordReset(token_hash=token_hash(token), user_id=user.id, expires_at=expires_at))
        # Envio em segundo plano: a resposta não revela, pelo tempo, se a conta existe.
        background.add_task(mailer.send_password_reset, user.email, token)
    return Message(message="Se a conta existir, enviaremos as instruções de recuperação.")


@router.post(
    "/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=limited,
    responses={400: {"description": "Código inválido ou expirado"}},
)
def reset_password(body: ResetPassword, db: DbDep) -> None:
    reset = db.scalar(
        select(PasswordReset).where(
            PasswordReset.token_hash == token_hash(body.token),
            PasswordReset.expires_at > utcnow(),
        )
    )
    if reset is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Código inválido ou expirado")
    user = db.get_one(User, reset.user_id)
    user.password_hash = hash_password(body.password)
    # Troca de senha encerra todas as sessões e invalida outros códigos.
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.execute(delete(PasswordReset).where(PasswordReset.user_id == user.id))
