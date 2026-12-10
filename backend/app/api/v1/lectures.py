from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user, require_teacher_or_admin
from app.db.models import AttendanceSession, Batch, BatchStudent, LectureSession
from app.db.session import get_db
from app.schemas.common import LectureCreate, LectureOut, LectureStatusUpdate
from app.services.event_dispatcher import log_activity, notify_batch_students

router = APIRouter(prefix="/lectures", tags=["lectures"])


def _to_lecture_out(db: Session, lec: LectureSession) -> LectureOut:
    marked = (
        db.query(AttendanceSession).filter(AttendanceSession.lecture_id == lec.id).first()
        is not None
    )
    return LectureOut(
        id=lec.id,
        batch_id=lec.batch_id,
        batch_name=lec.batch.name if lec.batch else None,
        teacher_profile_id=lec.teacher_profile_id,
        title=lec.title,
        subject=lec.subject,
        room=lec.room,
        scheduled_date=lec.scheduled_date,
        start_time=lec.start_time,
        end_time=lec.end_time,
        status=lec.status,
        attendance_marked=marked,
        created_at=lec.created_at,
    )


@router.get("", response_model=list[LectureOut])
def list_lectures(
    batch_id: str | None = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[LectureOut]:
    """List lectures scoped by user role (Admin: all, Teacher: assigned, Student: enrolled)."""
    query = db.query(LectureSession).filter(LectureSession.institute_id == user.institute_id)
    if batch_id:
        query = query.filter(LectureSession.batch_id == batch_id)

    if user.role == "teacher":
        assigned_batch_ids = [
            b.id
            for b in db.query(Batch)
            .filter(
                Batch.institute_id == user.institute_id,
                (Batch.teacher_profile_id == user.id)
                | (Batch.teacher_id == (user.teacher_id or "")),
            )
            .all()
        ]
        query = query.filter(
            (LectureSession.teacher_profile_id == user.id)
            | (LectureSession.batch_id.in_(assigned_batch_ids or ["__none__"]))
        )
    elif user.role == "student":
        enrolled_batch_ids = [
            e.batch_id
            for e in db.query(BatchStudent)
            .filter(
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or ""))
            )
            .all()
        ]
        if not enrolled_batch_ids:
            return []
        query = query.filter(LectureSession.batch_id.in_(enrolled_batch_ids))

    lectures = query.order_by(LectureSession.scheduled_date.desc(), LectureSession.start_time).all()
    return [_to_lecture_out(db, lec) for lec in lectures]


@router.post("", response_model=LectureOut, status_code=status.HTTP_201_CREATED)
def create_lecture(
    payload: LectureCreate,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> LectureOut:
    """Schedule a lecture session (Admin or assigned Teacher)."""
    batch = (
        db.query(Batch)
        .filter(Batch.id == payload.batch_id, Batch.institute_id == user.institute_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
    if batch.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot schedule lectures for an archived batch",
        )
    if user.role == "teacher":
        is_assigned = batch.teacher_profile_id == user.id or (
            user.teacher_id and batch.teacher_id == user.teacher_id
        )
        if not is_assigned:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers can only schedule lectures for assigned batches",
            )

    lec = LectureSession(
        institute_id=user.institute_id,
        batch_id=batch.id,
        teacher_profile_id=payload.teacher_profile_id or batch.teacher_profile_id or user.id,
        title=payload.title.strip(),
        subject=(payload.subject or batch.subject).strip(),
        room=payload.room,
        scheduled_date=payload.scheduled_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        status=payload.status,
        created_by=user.id,
    )
    db.add(lec)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="lecture_scheduled",
        entity_type="lecture",
        entity_id=lec.id,
        description=(
            f"Scheduled lecture '{lec.title}' for {batch.name} "
            f"on {lec.scheduled_date} ({lec.start_time})."
        ),
    )
    notify_batch_students(
        db=db,
        institute_id=user.institute_id,
        batch_id=batch.id,
        event_type="lecture_scheduled",
        title=f"New Lecture: {batch.name}",
        message=f"{lec.title} scheduled for {lec.scheduled_date} at {lec.start_time}.",
        link_path="/dashboard/schedule",
    )
    db.commit()
    db.refresh(lec)
    return _to_lecture_out(db, lec)


@router.patch("/{lecture_id}/status", response_model=LectureOut)
def update_lecture_status(
    lecture_id: str,
    payload: LectureStatusUpdate,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> LectureOut:
    """Transition lecture lifecycle status (scheduled -> in_progress -> finished)."""
    lec = (
        db.query(LectureSession)
        .filter(
            LectureSession.id == lecture_id,
            LectureSession.institute_id == user.institute_id,
        )
        .first()
    )
    if not lec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found")

    if user.role == "teacher" and lec.teacher_profile_id != user.id:
        batch = db.query(Batch).filter(Batch.id == lec.batch_id).first()
        if not batch or (
            batch.teacher_profile_id != user.id and batch.teacher_id != user.teacher_id
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers can only update lectures for their assigned batches",
            )

    prev = lec.status
    lec.status = payload.status
    log_activity(
        db=db,
        actor=user,
        action_type="lecture_status_changed",
        entity_type="lecture",
        entity_id=lec.id,
        description=f"Changed lecture '{lec.title}' status from {prev} to {payload.status}.",
    )
    if payload.status == "in_progress":
        notify_batch_students(
            db=db,
            institute_id=user.institute_id,
            batch_id=lec.batch_id,
            event_type="lecture_live",
            title="Lecture In Progress",
            message=f"{lec.title} is now live in {lec.room or 'classroom'}.",
            link_path="/dashboard/schedule",
        )
    db.commit()
    db.refresh(lec)
    return _to_lecture_out(db, lec)
