from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_bearer_token
from app.db.models import Profile, Student, Teacher
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)
ALLOWED_V1_ROLES = {"admin", "teacher", "student"}


@dataclass
class CurrentUser:
    """Authenticated user principal resolved from JWT and Profile table."""

    id: str
    email: str
    full_name: str
    role: str
    institute_id: str
    teacher_id: str | None = None
    student_id: str | None = None


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    x_dev_user_id: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> CurrentUser:
    """Resolve authenticated principal from Bearer JWT (or explicit dev header in dev mode)."""
    settings = get_settings()
    profile: Profile | None = None

    if credentials and credentials.credentials:
        payload = decode_bearer_token(credentials.credentials)
        user_id = str(payload.get("sub") or "")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing subject claim",
            )
        profile = db.query(Profile).filter(Profile.id == user_id).first()
        if not profile:
            meta = payload.get("user_metadata") or {}
            role = str(payload.get("role") or meta.get("role") or "student")
            if role == "master_admin":
                role = "admin"
            if role not in ALLOWED_V1_ROLES:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Unsupported role for IntelliX V1",
                )
            email = str(payload.get("email") or f"{user_id}@eskolaria.edu")
            full_name = str(
                payload.get("full_name") or meta.get("full_name") or email.split("@")[0]
            )
            institute_id = str(
                payload.get("institute_id")
                or meta.get("institute_id")
                or settings.default_institute_id
            )
            profile = Profile(
                id=user_id,
                email=email,
                full_name=full_name,
                role=role,
                institute_id=institute_id,
                is_activated=True,
            )
            db.add(profile)
            db.commit()
            db.refresh(profile)
    elif settings.environment == "development" and x_dev_user_id:
        profile = db.query(Profile).filter(Profile.id == x_dev_user_id).first()

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if profile.role not in ALLOWED_V1_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Role not permitted in IntelliX V1",
        )

    teacher = db.query(Teacher).filter(Teacher.profile_id == profile.id).first()
    student = db.query(Student).filter(Student.profile_id == profile.id).first()

    return CurrentUser(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        role=profile.role,
        institute_id=profile.institute_id,
        teacher_id=teacher.id if teacher else None,
        student_id=student.id if student else None,
    )


def require_admin(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """Allow only institute administrators."""
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return user


def require_teacher_or_admin(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """Allow faculty and administrators; block students."""
    if user.role not in {"admin", "teacher"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Faculty or administrator privileges required",
        )
    return user
