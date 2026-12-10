from collections.abc import Generator
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


def _make_engine(database_url: str) -> Any:
    connect_args: dict[str, Any] = {}
    if database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
    eng = create_engine(database_url, connect_args=connect_args, future=True)
    if database_url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection: Any, _connection_record: Any) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return eng


settings = get_settings()
engine = _make_engine(settings.database_url) if settings.database_url else None
SessionLocal = (
    sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    """Yield a transactional SQLAlchemy Session connected to Supabase Postgres."""
    if SessionLocal is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase DATABASE_URL is not configured for FastAPI.",
        )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
