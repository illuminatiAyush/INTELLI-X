from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import (
    activity_logs,
    analytics,
    attendance,
    auth,
    batches,
    lectures,
    notices,
    notifications,
    reports,
    resources,
    students,
)
from app.core.config import get_settings
from app.db.base import Base
from app.db.seed import seed_eskolaria_academy
from app.db.session import SessionLocal, engine


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Initialize schema and default Eskolaria Academy seed data on startup."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_eskolaria_academy(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    """Create configured FastAPI application instance."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    def health_check() -> dict[str, str]:
        return {"status": "ok", "institute": settings.institute_name}

    prefix = settings.api_v1_prefix
    app.include_router(auth.router, prefix=prefix)
    app.include_router(batches.router, prefix=prefix)
    app.include_router(lectures.router, prefix=prefix)
    app.include_router(attendance.router, prefix=prefix)
    app.include_router(students.router, prefix=prefix)
    app.include_router(notices.router, prefix=prefix)
    app.include_router(resources.router, prefix=prefix)
    app.include_router(analytics.router, prefix=prefix)
    app.include_router(activity_logs.router, prefix=prefix)
    app.include_router(notifications.router, prefix=prefix)
    app.include_router(reports.router, prefix=prefix)

    return app


app = create_app()
