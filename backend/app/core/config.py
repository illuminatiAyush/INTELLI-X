from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables."""

    app_name: str = "IntelliX V1 API"
    api_v1_prefix: str = "/api/v1"
    environment: str = "development"
    institute_name: str = "Eskolaria Academy"
    default_institute_id: str = "11111111-1111-1111-1111-111111111111"

    # Database: defaults to local SQLite file for zero-friction local dev
    database_url: str = "sqlite:///./intellix_v1.db"

    # Auth / JWT
    jwt_secret: str = "intellix-v1-dev-secret-change-in-production"
    jwt_algorithm: str = "HS256"
    supabase_url: str = ""
    supabase_jwt_secret: str = ""
    supabase_service_role_key: str = ""

    # Storage directory for uploaded learning resources
    upload_dir: str = "./uploads"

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
