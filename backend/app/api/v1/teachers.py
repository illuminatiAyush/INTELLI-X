import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, require_admin, require_teacher_or_admin
from app.db.models import Batch, InviteCode, Profile, Teacher
from app.db.session import get_db
from app.schemas.common import TeacherCreate, TeacherOut
from app.services.event_dispatcher import log_activity

router = APIRouter(prefix="/teachers", tags=["teachers"])


def _to_teacher_out(db: Session, teacher: Teacher) -> TeacherOut:
    batch_count = (
        db.query(Batch)
        .filter(Batch.teacher_id == teacher.id, Batch.is_archived.is_(False))
        .count()
    )
    return TeacherOut(
        id=teacher.id,
        profile_id=teacher.profile_id,
        name=teacher.name,
        email=teacher.email,
        phone=teacher.phone,
        specialization=teacher.specialization,
        batch_count=batch_count,
        created_at=teacher.created_at,
    )


@router.get("", response_model=list[TeacherOut])
def list_teachers(
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[TeacherOut]:
    """List faculty members in the institute."""
    teachers = (
        db.query(Teacher)
        .filter(Teacher.institute_id == user.institute_id)
        .order_by(Teacher.name)
        .all()
    )
    return [_to_teacher_out(db, t) for t in teachers]


@router.post("", response_model=TeacherOut, status_code=status.HTTP_201_CREATED)
def create_teacher(
    payload: TeacherCreate,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> TeacherOut:
    """Provision a faculty member profile and generate an onboarding invite code."""
    email = payload.email.strip().lower()
    existing = (
        db.query(Teacher)
        .filter(Teacher.email == email, Teacher.institute_id == user.institute_id)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A faculty member with this email already exists",
        )

    profile = db.query(Profile).filter(Profile.email == email).first()
    if not profile:
        profile = Profile(
            email=email,
            full_name=payload.name.strip(),
            phone=payload.phone,
            role="teacher",
            institute_id=user.institute_id,
            is_activated=False,
        )
        db.add(profile)
        db.flush()

    teacher = Teacher(
        profile_id=profile.id,
        institute_id=user.institute_id,
        name=payload.name.strip(),
        email=email,
        phone=payload.phone,
        specialization=payload.specialization,
    )
    db.add(teacher)
    db.flush()

    code = secrets.token_hex(3).upper()
    db.add(
        InviteCode(
            code=code,
            email=email,
            role="teacher",
            full_name=teacher.name,
            institute_id=user.institute_id,
        )
    )

    log_activity(
        db=db,
        actor=user,
        action_type="teacher_created",
        entity_type="teacher",
        entity_id=teacher.id,
        description=(
            f"Provisioned faculty member {teacher.name} ({teacher.specialization or 'General'}) "
            f"with invite code {code}."
        ),
    )
    db.commit()
    db.refresh(teacher)
    return _to_teacher_out(db, teacher)


@router.delete("/{teacher_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_teacher(
    teacher_id: str,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    """Remove a faculty record (Admin only)."""
    teacher = (
        db.query(Teacher)
        .filter(Teacher.id == teacher_id, Teacher.institute_id == user.institute_id)
        .first()
    )
    if not teacher:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found")

    name = teacher.name
    db.delete(teacher)
    log_activity(
        db=db,
        actor=user,
        action_type="teacher_deleted",
        entity_type="teacher",
        entity_id=teacher_id,
        description=f"Removed faculty record for {name}.",
    )
    db.commit()
