import time
import uuid
from collections import defaultdict, deque
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.v1 import (
    activity_logs,
    analytics,
    attendance,
    auth,
    batches,
    dashboard,
    institute,
    lectures,
    notices,
    notifications,
    reports,
    resources,
    students,
    teachers,
)
from app.core.config import get_settings
from app.db.session import get_db


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Supabase-strict FastAPI lifespan (schema/seed live in Supabase migrations)."""
    yield


def create_app() -> FastAPI:
    """Create configured FastAPI application instance with compression, rate limits & probes."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(GZipMiddleware, minimum_size=512)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Bounded sliding-window per-IP rate limiter with memory cap
    rate_buckets: dict[str, deque[float]] = defaultdict(deque)
    window_sec = 60.0

    @app.middleware("http")
    async def request_context_and_rate_limit_middleware(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        now = time.monotonic()

        if (
            settings.environment != "test"
            and settings.rate_limit_rpm > 0
            and not request.url.path.startswith("/health")
        ):
            client_ip = request.client.host if request.client else "unknown"
            if len(rate_buckets) > 10_000:
                rate_buckets.clear()
            bucket = rate_buckets[client_ip]
            cutoff = now - window_sec
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= settings.rate_limit_rpm:
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Rate limit exceeded. Retry shortly."},
                    headers={
                        "X-Request-ID": req_id,
                        "Retry-After": "60",
                    },
                )
            bucket.append(now)

        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        response.headers["X-Request-ID"] = req_id
        response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
        return response

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(_request: Request, _exc: IntegrityError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": "Operation violates database uniqueness or foreign key constraint."},
        )

    @app.get("/health")
    @app.get("/health/live")
    def health_check() -> dict[str, str]:
        return {"status": "ok", "institute": settings.institute_name}

    @app.get("/health/ready")
    def readiness_check(db: Session = Depends(get_db)) -> dict[str, str]:
        """Verify live Supabase Postgres query execution."""
        db.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}

    prefix = settings.api_v1_prefix
    app.include_router(auth.router, prefix=prefix)
    app.include_router(institute.router, prefix=prefix)
    app.include_router(dashboard.router, prefix=prefix)
    app.include_router(teachers.router, prefix=prefix)
    app.include_router(students.router, prefix=prefix)
    app.include_router(batches.router, prefix=prefix)
    app.include_router(lectures.router, prefix=prefix)
    app.include_router(attendance.router, prefix=prefix)
    app.include_router(notices.router, prefix=prefix)
    app.include_router(resources.router, prefix=prefix)
    app.include_router(analytics.router, prefix=prefix)
    app.include_router(activity_logs.router, prefix=prefix)
    app.include_router(notifications.router, prefix=prefix)
    app.include_router(reports.router, prefix=prefix)

    return app


app = create_app()
