from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables."""

    app_name: str = "IntelliX V1 API"
    api_v1_prefix: str = "/api/v1"
    environment: str = "development"
    institute_name: str = "Eskolaria Academy"
    default_institute_id: str = "11111111-1111-1111-1111-111111111111"

    # Database: Supabase Postgres connection string (empty at import time unless configured)
    database_url: str = ""

    # Supabase Auth & Project configuration (strictly Supabase-backed)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_jwt_secret: str = ""
    supabase_service_role_key: str = ""
    jwt_algorithm: str = "HS256"
    # Test-only JWT fallback secret (used only by automated test suite)
    jwt_secret: str = "intellix-v1-dev-secret-change-in-production"

    # Storage directory for uploaded learning resources
    upload_dir: str = "./uploads"

    # Connection pooling & scaling controls (Supavisor / Postgres)
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_recycle: int = 1800
    db_statement_timeout_ms: int = 10000
    rate_limit_rpm: int = 240

    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
