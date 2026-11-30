"""RoadWatch FastAPI application entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager
from secrets import compare_digest

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.security import HTTPBasic
from fastapi.staticfiles import StaticFiles

from app.api import (
    routes_health,
    routes_hazards,
    routes_jobs,
    routes_settings,
    routes_simulation,
)
from app.core.config import settings
from app.core.logging import get_logger, setup_logging

setup_logging()
log = get_logger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    from app.db.database import init_db

    if settings.environment == "hosted" and not (
        settings.access_password and settings.access_password.get_secret_value()
    ):
        raise RuntimeError("Set ROADWATCH_ACCESS_PASSWORD before starting hosted RoadWatch.")

    init_db()
    from app.ml.model_registry import model_status, start_default_model_download

    log.info("RoadWatch API starting (env=%s)", settings.environment)
    start_default_model_download()
    status = model_status()
    if status["ready"]:
        log.info("Model weights ready: %s (%s)", status["filename"], status["source"])
    elif not status["downloading"]:
        log.warning("Model weights not found — image/video inference will be unavailable")
    yield
    log.info("RoadWatch API shutting down")


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Local-first road-hazard detection and mapping platform.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.environment == "hosted":
    basic_auth = HTTPBasic(realm="RoadWatch")

    @app.middleware("http")
    async def require_hosted_credentials(request: Request, call_next):
        if request.method in {"GET", "HEAD"} and request.url.path == "/healthz":
            return await call_next(request)

        try:
            credentials = await basic_auth(request)
            password = settings.access_password
            valid_username = compare_digest(credentials.username.encode(), b"roadwatch")
            valid_password = password is not None and compare_digest(
                credentials.password.encode(), password.get_secret_value().encode()
            )
            if not (valid_username and valid_password):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid credentials.",
                    headers={"WWW-Authenticate": 'Basic realm="RoadWatch"'},
                )
        except HTTPException as exc:
            return JSONResponse(
                status_code=exc.status_code,
                content={"detail": exc.detail},
                headers=exc.headers,
            )

        if request.method not in {"GET", "HEAD", "OPTIONS"} and request.headers.get(
            "sec-fetch-site"
        ) in {"same-site", "cross-site"}:
            return JSONResponse(status_code=403, content={"detail": "Use the RoadWatch origin."})

        return await call_next(request)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


def root() -> dict:
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "health": "/api/health",
    }


app.add_api_route(
    "/healthz", routes_health.readiness, methods=["GET", "HEAD"], include_in_schema=False
)

api_routes = [
    routes_health,
    routes_jobs,
    routes_hazards,
    routes_simulation,
    routes_settings,
]
for module in api_routes:
    app.include_router(module.router, prefix="/api")

if settings.frontend_dir is None:
    app.add_api_route("/", root)
else:
    frontend_dir = settings.frontend_dir
    app.mount("/assets", StaticFiles(directory=frontend_dir / "assets"), name="frontend-assets")

    def frontend() -> FileResponse:
        return FileResponse(frontend_dir / "index.html", headers={"Cache-Control": "no-cache"})

    for path in ("/", "/studio", "/map", "/simulation", "/voice-report", "/night-companion", "/settings"):
        app.add_api_route(path, frontend, methods=["GET", "HEAD"], include_in_schema=False)
