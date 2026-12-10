import os
from collections.abc import Generator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.base import Base
from app.db.seed import (
    ADMIN_PROFILE_ID,
    INSTITUTE_ID,
    STUDENT1_PROFILE_ID,
    STUDENT2_PROFILE_ID,
    TEACHER1_PROFILE_ID,
    TEACHER2_PROFILE_ID,
    seed_eskolaria_academy,
)
from app.db.session import get_db
from app.main import create_app

os.environ["ENVIRONMENT"] = "test"
os.environ["SUPABASE_JWT_SECRET"] = "test-supabase-jwt-secret-32-bytes-min"
get_settings.cache_clear()


@pytest.fixture(scope="function")
def db_session(tmp_path: Path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_intellix.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_fk(dbapi_conn: Any, _rec: Any) -> None:
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    db = TestingSession()
    seed_eskolaria_academy(db)
    try:
        yield db
    finally:
        db.close()
        engine.dispose()


@pytest.fixture(scope="function")
def client(db_session: Session, tmp_path: Path) -> Generator[TestClient, None, None]:
    settings = get_settings()
    settings.upload_dir = str(tmp_path / "uploads")

    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c


def auth_headers(role: str, profile_id: str, email: str, full_name: str) -> dict[str, str]:
    token = create_access_token(
        subject=profile_id,
        role=role,
        email=email,
        institute_id=INSTITUTE_ID,
        full_name=full_name,
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers() -> dict[str, str]:
    return auth_headers("admin", ADMIN_PROFILE_ID, "admin@eskolaria.edu", "Arvind Kulkarni")


@pytest.fixture
def teacher1_headers() -> dict[str, str]:
    return auth_headers("teacher", TEACHER1_PROFILE_ID, "verma@eskolaria.edu", "Prof. Rajesh Verma")


@pytest.fixture
def teacher2_headers() -> dict[str, str]:
    return auth_headers("teacher", TEACHER2_PROFILE_ID, "ray@eskolaria.edu", "Dr. Ananya Ray")


@pytest.fixture
def student1_headers() -> dict[str, str]:
    return auth_headers("student", STUDENT1_PROFILE_ID, "aarav@eskolaria.edu", "Aarav Mehta")


@pytest.fixture
def student2_headers() -> dict[str, str]:
    return auth_headers("student", STUDENT2_PROFILE_ID, "riya@eskolaria.edu", "Riya Sen")
