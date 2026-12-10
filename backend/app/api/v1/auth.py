from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user
from app.core.security import create_access_token
from app.db.models import BatchStudent, InviteCode, Profile, Student, Teacher
from app.db.session import get_db
from app.schemas.common import ActivateAccountRequest, ActivateAccountResponse, UserOut
from app.services.event_dispatcher import log_activity

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=UserOut)
def get_me(user: CurrentUser = Depends(get_current_user)) -> UserOut:
    """Return the authenticated V1 user principal."""
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,  # type: ignore[arg-type]
        institute_id=user.institute_id,
        teacher_id=user.teacher_id,
        student_id=user.student_id,
    )


@router.post("/activate", response_model=ActivateAccountResponse)
def activate_account(
    payload: ActivateAccountRequest,
    db: Session = Depends(get_db),
) -> ActivateAccountResponse:
    """Activate an admin-provisioned student or teacher account using an invite code."""
    code = payload.invite_code.strip().upper()
    email = payload.email.strip().lower()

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
            detail="Invalid or already used invite code for this email",
        )

    profile = db.query(Profile).filter(Profile.email == email).first()
    if not profile:
        profile = Profile(
            email=email,
            full_name=invite.full_name,
            role=invite.role,
            institute_id=invite.institute_id,
            is_activated=True,
        )
        db.add(profile)
        db.flush()
    else:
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
            f"{profile.full_name} ({profile.role}) activated account via invite code {code}."
        ),
    )
    db.commit()

    token = create_access_token(
        subject=profile.id,
        role=profile.role,
        email=profile.email,
        institute_id=profile.institute_id,
        full_name=profile.full_name,
    )
    return ActivateAccountResponse(
        activated=True,
        access_token=token,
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
