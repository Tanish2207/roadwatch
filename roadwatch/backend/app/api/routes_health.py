"""Health and readiness endpoint."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Response
from sqlalchemy import text

from app.core.config import settings
from app.db.database import engine
from app.ml.model_registry import model_status

router = APIRouter(tags=["health"])


def database_is_ready() -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001
        return False
    return True


def readiness() -> Response:
    return Response(status_code=200 if database_is_ready() else 503)


@router.get("/health")
def health() -> dict:
    db_ok = database_is_ready()
    model = model_status()

    status = "ok" if db_ok else "degraded"
    return {
        "status": status,
        "backend": "ok",
        "database": "ok" if db_ok else "error",
        "model": model,
        "environment": settings.environment,
        "time": datetime.now(timezone.utc).isoformat(),
    }
