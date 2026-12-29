"""Ponto de entrada: uvicorn app.main:app"""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .config import Settings, get_settings
from .db import make_engine, make_sessionmaker
from .routers import auth, health, sync

DESCRIPTION = """
API opcional da **Minha Agenda**, um PWA offline-first. O app funciona sem ela; a API
guarda uma cópia dos dados para sincronizar entre aparelhos.

- Autenticação por **token Bearer** (sem cookies: o frontend fica no GitHub Pages e a API
  em outro domínio).
- Sincronização com **revisões**: conflitos retornam `409` com a versão do servidor, nunca
  sobrescrevem dados.
"""


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=logging.INFO)

    app = FastAPI(
        title="Minha Agenda API",
        version=__version__,
        description=DESCRIPTION,
        docs_url="/docs",
        redoc_url=None,
    )
    engine = make_engine(settings.database_url)
    app.state.settings = settings
    app.state.engine = engine
    app.state.sessionmaker = make_sessionmaker(engine)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,  # tokens vão no cabeçalho Authorization, não em cookies
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=600,
    )
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(sync.router)
    return app


app = create_app()
