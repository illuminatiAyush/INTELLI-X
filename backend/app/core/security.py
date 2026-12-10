import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from fastapi import HTTPException, status

from app.core.config import get_settings


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    if not stored_hash or not stored_hash.startswith("pbkdf2_sha256$"):
        return False
    parts = stored_hash.split("$", 2)
    if len(parts) != 3:
        return False
    _, salt, expected_hex = parts
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def create_access_token(
    subject: str,
    role: str,
    email: str,
    institute_id: str,
    full_name: str = "User",
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed JWT token compatible with local and test clients."""
    settings = get_settings()
    expire = datetime.now(UTC) + (expires_delta or timedelta(hours=24))
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "email": email,
        "institute_id": institute_id,
        "full_name": full_name,
        "user_metadata": {
            "role": role,
            "institute_id": institute_id,
            "full_name": full_name,
        },
        "exp": expire,
    }
    return str(jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm))


def decode_bearer_token(token: str) -> dict[str, Any]:
    """Decode and verify JWT using configured Supabase or local secret."""
    settings = get_settings()
    secrets_to_try = [s for s in [settings.supabase_jwt_secret, settings.jwt_secret] if s]

    for secret in secrets_to_try:
        try:
            decoded: dict[str, Any] = jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            return decoded
        except jwt.PyJWTError:
            continue

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
        headers={"WWW-Authenticate": "Bearer"},
    )
