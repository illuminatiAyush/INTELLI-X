import secrets
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user, require_admin
from app.db.models import Batch, BatchStudent, InviteCode, Profile, Student, Teacher
from app.db.session import get_db
from app.schemas.common import (
    ActivateProfileRequest,
    ActivateProfileResponse,
    InviteCreateRequest,
    InviteOut,
    ProfileUpdateRequest,
    UserOut,
)
from app.services.event_dispatcher import log_activity

router = APIRouter(prefix="/auth", tags=["auth"])


def _to_user_out(db: Session, profile: Profile) -> UserOut:
    teacher = db.query(Teacher).filter(Teacher.profile_id == profile.id).first()
    student = db.query(Student).filter(Student.profile_id == profile.id).first()
    return UserOut(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        role=profile.role,  # type: ignore[arg-type]
        institute_id=profile.institute_id,
        teacher_id=teacher.id if teacher else None,
        student_id=student.id if student else None,
    )


@router.get("/me", response_model=UserOut)
def get_me(user: CurrentUser = Depends(get_current_user)) -> UserOut:
    """Return the authenticated Supabase user principal."""
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,  # type: ignore[arg-type]
        institute_id=user.institute_id,
        teacher_id=user.teacher_id,
        student_id=user.student_id,
    )


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: ProfileUpdateRequest,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Update authenticated user's display name or phone in Supabase Postgres."""
    profile = db.query(Profile).filter(Profile.id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")

    if payload.full_name is not None:
        profile.full_name = payload.full_name.strip()
    if payload.phone is not None:
        profile.phone = payload.phone.strip()

    db.commit()
    db.refresh(profile)
    return _to_user_out(db, profile)


@router.post("/invites", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def create_invite_code(
    payload: InviteCreateRequest,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> InviteOut:
    """Generate a single-use invite activation code for a student or teacher (Admin only)."""
    email = payload.email.strip().lower()
    if payload.batch_id:
        batch = (
            db.query(Batch)
            .filter(Batch.id == payload.batch_id, Batch.institute_id == user.institute_id)
            .first()
        )
        if not batch:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")

    code = secrets.token_hex(3).upper()
    while db.query(InviteCode).filter(InviteCode.code == code).first():
        code = secrets.token_hex(3).upper()

    invite = InviteCode(
        code=code,
        email=email,
        role=payload.role,
        full_name=payload.full_name.strip(),
        institute_id=user.institute_id,
        batch_id=payload.batch_id,
        parent_name=payload.parent_name,
        parent_phone=payload.parent_phone,
    )
    db.add(invite)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="invite_created",
        entity_type="invite",
        entity_id=invite.id,
        description=(
            f"Generated invite code {code} for {invite.full_name} ({invite.role}, {email})."
        ),
    )
    db.commit()
    db.refresh(invite)
    return InviteOut.model_validate(invite)


@router.get("/invites", response_model=list[InviteOut])
def list_invite_codes(
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[InviteOut]:
    """List invite codes generated for the institute (Admin only)."""
    invites = (
        db.query(InviteCode)
        .filter(InviteCode.institute_id == user.institute_id)
        .order_by(InviteCode.created_at.desc())
        .all()
    )
    return [InviteOut.model_validate(item) for item in invites]


@router.post("/activate-profile", response_model=ActivateProfileResponse)
def activate_supabase_profile(
    payload: ActivateProfileRequest,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ActivateProfileResponse:
    """Link an authenticated Supabase Auth user to an admin invite code & institute roster."""
    code = payload.invite_code.strip().upper()
    email = user.email.strip().lower()

    invite = (
        db.query(InviteCode)
        .filter(
            InviteCode.code == code,
            InviteCode.email == email,
            InviteCode.used_at.is_(None),
        )
        .first()
    )
    if not invite:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used invite code for this Supabase account email",
        )

    profile = db.query(Profile).filter(Profile.id == user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")

    profile.full_name = invite.full_name
    profile.role = invite.role
    profile.institute_id = invite.institute_id
    profile.is_activated = True

    teacher_id: str | None = None
    student_id: str | None = None

    if invite.role == "student":
        student = db.query(Student).filter(Student.profile_id == profile.id).first()
        if not student:
            student = Student(
                profile_id=profile.id,
                institute_id=invite.institute_id,
                name=invite.full_name,
                email=email,
                parent_name=invite.parent_name,
                parent_phone=invite.parent_phone,
            )
            db.add(student)
            db.flush()
        student_id = student.id
        if invite.batch_id:
            existing_enr = (
                db.query(BatchStudent)
                .filter(
                    BatchStudent.batch_id == invite.batch_id,
                    BatchStudent.student_id == student.id,
                )
                .first()
            )
            if not existing_enr:
                db.add(
                    BatchStudent(
                        batch_id=invite.batch_id,
                        student_id=student.id,
                        student_profile_id=profile.id,
                        institute_id=invite.institute_id,
                    )
                )
    elif invite.role == "teacher":
        teacher = db.query(Teacher).filter(Teacher.profile_id == profile.id).first()
        if not teacher:
            teacher = Teacher(
                profile_id=profile.id,
                institute_id=invite.institute_id,
                name=invite.full_name,
                email=email,
            )
            db.add(teacher)
            db.flush()
        teacher_id = teacher.id

    invite.used_at = datetime.now(UTC)

    actor = CurrentUser(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        role=profile.role,
        institute_id=profile.institute_id,
        teacher_id=teacher_id,
        student_id=student_id,
    )
    log_activity(
        db=db,
        actor=actor,
        action_type="account_activated",
        entity_type="profile",
        entity_id=profile.id,
        description=(
            f"{profile.full_name} ({profile.role}) linked Supabase account via invite code {code}."
        ),
    )
    db.commit()

    return ActivateProfileResponse(
        activated=True,
        user=UserOut(
            id=profile.id,
            email=profile.email,
            full_name=profile.full_name,
            role=profile.role,  # type: ignore[arg-type]
            institute_id=profile.institute_id,
            teacher_id=teacher_id,
            student_id=student_id,
        ),
    )
