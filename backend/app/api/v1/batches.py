import secrets
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.deps import CurrentUser, get_current_user, require_admin
from app.db.models import Batch, BatchStudent, Student, Teacher
from app.db.session import get_db
from app.schemas.common import (
    BatchCreate,
    BatchOut,
    BatchUpdate,
    EnrollStudentRequest,
    StudentOut,
)
from app.services.event_dispatcher import log_activity

router = APIRouter(prefix="/batches", tags=["batches"])


def _to_batch_out(db: Session, batch: Batch) -> BatchOut:
    count = db.query(BatchStudent).filter(BatchStudent.batch_id == batch.id).count()
    teacher_name = batch.teacher.name if batch.teacher else None
    return BatchOut(
        id=batch.id,
        institute_id=batch.institute_id,
        name=batch.name,
        subject=batch.subject,
        teacher_id=batch.teacher_id,
        teacher_profile_id=batch.teacher_profile_id,
        teacher_name=teacher_name,
        join_code=batch.join_code,
        max_uses=batch.max_uses,
        is_archived=batch.is_archived,
        archived_at=batch.archived_at,
        student_count=count,
        created_at=batch.created_at,
    )


def _assert_batch_access(db: Session, user: CurrentUser, batch: Batch) -> None:
    if batch.institute_id != user.institute_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
    if user.role == "admin":
        return
    if user.role == "teacher":
        if batch.teacher_profile_id == user.id or (
            user.teacher_id and batch.teacher_id == user.teacher_id
        ):
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not assigned to this batch",
        )
    if user.role == "student":
        enrolled = (
            db.query(BatchStudent)
            .filter(
                BatchStudent.batch_id == batch.id,
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or "")),
            )
            .first()
        )
        if enrolled:
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enrolled in this batch",
        )


@router.get("", response_model=list[BatchOut])
def list_batches(
    include_archived: bool = Query(default=False),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BatchOut]:
    """List batches scoped strictly by the user's role."""
    query = db.query(Batch).filter(Batch.institute_id == user.institute_id)
    if not include_archived:
        query = query.filter(Batch.is_archived.is_(False))

    if user.role == "teacher":
        query = query.filter(
            (Batch.teacher_profile_id == user.id)
            | (Batch.teacher_id == (user.teacher_id or ""))
        )
    elif user.role == "student":
        enr_ids = [
            row.batch_id
            for row in db.query(BatchStudent)
            .filter(
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or ""))
            )
            .all()
        ]
        if not enr_ids:
            return []
        query = query.filter(Batch.id.in_(enr_ids))

    batches = (
        query.options(joinedload(Batch.teacher))
        .order_by(Batch.created_at.desc())
        .all()
    )
    if not batches:
        return []

    batch_ids = [b.id for b in batches]
    counts_rows = (
        db.query(BatchStudent.batch_id, func.count(BatchStudent.id))
        .filter(BatchStudent.batch_id.in_(batch_ids))
        .group_by(BatchStudent.batch_id)
        .all()
    )
    count_map = {bid: int(cnt) for bid, cnt in counts_rows}
    return [
        BatchOut(
            id=b.id,
            institute_id=b.institute_id,
            name=b.name,
            subject=b.subject,
            teacher_id=b.teacher_id,
            teacher_profile_id=b.teacher_profile_id,
            teacher_name=b.teacher.name if b.teacher else None,
            join_code=b.join_code,
            max_uses=b.max_uses,
            is_archived=b.is_archived,
            archived_at=b.archived_at,
            student_count=count_map.get(b.id, 0),
            created_at=b.created_at,
        )
        for b in batches
    ]


@router.post("", response_model=BatchOut, status_code=status.HTTP_201_CREATED)
def create_batch(
    payload: BatchCreate,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BatchOut:
    """Create a new batch (Admin only)."""
    teacher_profile_id: str | None = None
    if payload.teacher_id:
        teacher = (
            db.query(Teacher)
            .filter(
                Teacher.id == payload.teacher_id,
                Teacher.institute_id == user.institute_id,
            )
            .first()
        )
        if not teacher:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found")
        teacher_profile_id = teacher.profile_id

    join_code = secrets.token_hex(4).upper()
    batch = Batch(
        institute_id=user.institute_id,
        name=payload.name.strip(),
        subject=payload.subject.strip(),
        teacher_id=payload.teacher_id,
        teacher_profile_id=teacher_profile_id,
        join_code=join_code,
        max_uses=payload.max_uses,
    )
    db.add(batch)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="batch_created",
        entity_type="batch",
        entity_id=batch.id,
        description=f"Created batch '{batch.name}' ({batch.subject}).",
    )
    db.commit()
    db.refresh(batch)
    return _to_batch_out(db, batch)


@router.patch("/{batch_id}", response_model=BatchOut)
def update_batch(
    batch_id: str,
    payload: BatchUpdate,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BatchOut:
    """Update batch properties or archive/unarchive a batch (Admin only)."""
    batch = (
        db.query(Batch)
        .filter(Batch.id == batch_id, Batch.institute_id == user.institute_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")

    if payload.name is not None:
        batch.name = payload.name.strip()
    if payload.subject is not None:
        batch.subject = payload.subject.strip()
    if payload.teacher_id is not None:
        teacher = (
            db.query(Teacher)
            .filter(Teacher.id == payload.teacher_id, Teacher.institute_id == user.institute_id)
            .first()
        )
        if not teacher:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found")
        batch.teacher_id = teacher.id
        batch.teacher_profile_id = teacher.profile_id
    if payload.is_archived is not None:
        batch.is_archived = payload.is_archived
        batch.archived_at = datetime.now(UTC) if payload.is_archived else None
        action = "batch_archived" if payload.is_archived else "batch_restored"
        verb = "Archived" if payload.is_archived else "Restored"
        log_activity(
            db=db,
            actor=user,
            action_type=action,
            entity_type="batch",
            entity_id=batch.id,
            description=f"{verb} batch '{batch.name}'.",
        )

    db.commit()
    db.refresh(batch)
    return _to_batch_out(db, batch)


@router.get("/{batch_id}", response_model=BatchOut)
def get_batch_detail(
    batch_id: str,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BatchOut:
    """Return single batch metadata if authorized."""
    batch = db.query(Batch).filter(Batch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
    _assert_batch_access(db, user, batch)
    return _to_batch_out(db, batch)


@router.get("/{batch_id}/students", response_model=list[StudentOut])
def list_batch_students(
    batch_id: str,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StudentOut]:
    """List students enrolled in a batch (Student cannot browse other students)."""
    if user.role == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students cannot view full batch rosters",
        )
    batch = db.query(Batch).filter(Batch.id == batch_id).first()
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
    _assert_batch_access(db, user, batch)

    enrollments = db.query(BatchStudent).filter(BatchStudent.batch_id == batch_id).all()
    student_ids = [e.student_id for e in enrollments]
    if not student_ids:
        return []
    students = db.query(Student).filter(Student.id.in_(student_ids)).order_by(Student.name).all()
    return [StudentOut.model_validate(s) for s in students]


@router.post("/{batch_id}/students", status_code=status.HTTP_201_CREATED)
def enroll_student(
    batch_id: str,
    payload: EnrollStudentRequest,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Enroll a student in a batch (Admin only)."""
    batch = (
        db.query(Batch)
        .filter(Batch.id == batch_id, Batch.institute_id == user.institute_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
    if batch.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot enroll students into an archived batch",
        )

    student = (
        db.query(Student)
        .filter(Student.id == payload.student_id, Student.institute_id == user.institute_id)
        .first()
    )
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    existing = (
        db.query(BatchStudent)
        .filter(BatchStudent.batch_id == batch.id, BatchStudent.student_id == student.id)
        .first()
    )
    if existing:
        return {"status": "already_enrolled"}

    db.add(
        BatchStudent(
            batch_id=batch.id,
            student_id=student.id,
            student_profile_id=student.profile_id,
            institute_id=user.institute_id,
        )
    )
    log_activity(
        db=db,
        actor=user,
        action_type="student_enrolled",
        entity_type="batch",
        entity_id=batch.id,
        description=f"Enrolled student {student.name} into batch '{batch.name}'.",
    )
    db.commit()
    return {"status": "enrolled"}


@router.delete("/{batch_id}/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def unenroll_student(
    batch_id: str,
    student_id: str,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    """Unenroll a student from a batch (Admin only)."""
    batch = (
        db.query(Batch)
        .filter(Batch.id == batch_id, Batch.institute_id == user.institute_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")

    enrollment = (
        db.query(BatchStudent)
        .filter(BatchStudent.batch_id == batch_id, BatchStudent.student_id == student_id)
        .first()
    )
    if not enrollment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")

    student = db.query(Student).filter(Student.id == student_id).first()
    db.delete(enrollment)
    log_activity(
        db=db,
        actor=user,
        action_type="student_unenrolled",
        entity_type="batch",
        entity_id=batch.id,
        description=(
            f"Removed student {student.name if student else student_id} "
            f"from batch '{batch.name}'."
        ),
    )
    db.commit()
