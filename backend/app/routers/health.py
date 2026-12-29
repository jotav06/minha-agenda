import logging

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text

from ..deps import DbDep
from ..schemas import HealthOut

router = APIRouter(prefix="/api/health", tags=["saúde"])
logger = logging.getLogger("agenda.health")


@router.get(
    "", response_model=HealthOut, response_model_exclude_none=True, summary="A API está no ar"
)
def health() -> HealthOut:
    return HealthOut(status="ok")


@router.get(
    "/db",
    response_model=HealthOut,
    responses={503: {"model": HealthOut}},
    summary="O banco responde (somente leitura)",
)
def health_db(db: DbDep) -> HealthOut | JSONResponse:
    try:
        if db.execute(text("SELECT 1")).scalar_one() == 1:
            return HealthOut(status="ok", database="connected")
    except Exception:
        # Nunca devolver detalhes da exceção: podem conter credenciais.
        logger.exception("Falha na verificação do banco")
    return JSONResponse(status_code=503, content={"status": "error", "database": "unavailable"})
