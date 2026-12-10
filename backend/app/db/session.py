from collections.abc import Generator
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


def _is_supavisor_transaction_pooler(database_url: str) -> bool:
    """Detect Supabase Supavisor / PgBouncer transaction-mode URLs."""
    lower = database_url.lower()
    return ":6543/" in lower or "pgbouncer=true" in lower


def _make_engine(database_url: str) -> Any:
    settings = get_settings()
    connect_args: dict[str, Any] = {}
    engine_kwargs: dict[str, Any] = {"future": True}

    if database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
    else:
        connect_args["options"] = f"-c statement_timeout={settings.db_statement_timeout_ms}"
        if _is_supavisor_transaction_pooler(database_url):
            # Transaction pooler (port 6543) requires NullPool and disabled prepared statements.
            engine_kwargs["poolclass"] = NullPool
            if "psycopg" in database_url:
                connect_args["prepare_threshold"] = None
        else:
            engine_kwargs["pool_pre_ping"] = True
            engine_kwargs["pool_size"] = settings.db_pool_size
            engine_kwargs["max_overflow"] = settings.db_max_overflow
            engine_kwargs["pool_recycle"] = settings.db_pool_recycle

    eng = create_engine(database_url, connect_args=connect_args, **engine_kwargs)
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
