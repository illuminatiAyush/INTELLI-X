from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import HTTPException, status

from app.core.config import get_settings


def create_access_token(
    subject: str,
    role: str,
    email: str,
    institute_id: str,
    full_name: str = "User",
    expires_delta: timedelta | None = None,
) -> str:
    """Create a Supabase-compatible signed JWT payload (used in automated tests)."""
    settings = get_settings()
    secret = settings.supabase_jwt_secret or settings.jwt_secret
    expire = datetime.now(UTC) + (expires_delta or timedelta(hours=24))
    payload: dict[str, Any] = {
        "sub": subject,
        "aud": "authenticated",
        "role": "authenticated",
        "email": email,
        "app_metadata": {
            "role": role,
            "institute_id": institute_id,
        },
        "user_metadata": {
            "role": role,
            "institute_id": institute_id,
            "full_name": full_name,
        },
        "exp": expire,
    }
    return str(jwt.encode(payload, secret, algorithm=settings.jwt_algorithm))


def decode_bearer_token(token: str) -> dict[str, Any]:
    """Decode and verify a Supabase Auth JWT using configured SUPABASE_JWT_SECRET."""
    settings = get_settings()
    secrets_to_try: list[str] = []
    if settings.supabase_jwt_secret:
        secrets_to_try.append(settings.supabase_jwt_secret)
    if settings.environment == "test" and settings.jwt_secret:
        secrets_to_try.append(settings.jwt_secret)

    if not secrets_to_try:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SUPABASE_JWT_SECRET is not configured for JWT verification.",
        )

    for secret in secrets_to_try:
        try:
            decoded: dict[str, Any] = jwt.decode(
                token,
                secret,
                algorithms=[settings.jwt_algorithm],
                options={"verify_aud": False},
            )
            return decoded
        except jwt.PyJWTError:
            continue

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired Supabase authentication token",
        headers={"WWW-Authenticate": "Bearer"},
    )
