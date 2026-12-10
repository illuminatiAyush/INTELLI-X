from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, require_admin, require_teacher_or_admin
from app.db.models import (
    AttendanceRecord,
    BatchStudent,
    ParentCallLog,
    Student,
)
from app.db.session import get_db
from app.schemas.common import ParentCallCreate, ParentCallOut, StudentCreate, StudentOut
from app.services.event_dispatcher import log_activity, notify_admins

router = APIRouter(prefix="/students", tags=["students"])


@router.get("", response_model=list[StudentOut])
def list_students(
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[StudentOut]:
    """List students (Admin sees all; Teacher sees enrolled students in assigned batches)."""
    students = (
        db.query(Student)
        .filter(Student.institute_id == user.institute_id)
        .order_by(Student.name)
        .all()
    )
    out: list[StudentOut] = []
    for stu in students:
        recs = db.query(AttendanceRecord).filter(AttendanceRecord.student_id == stu.id).all()
        rate: float | None = None
        if recs:
            attended = sum(1 for r in recs if r.status in {"present", "late"})
            rate = round((attended / len(recs)) * 100.0, 1)
        item = StudentOut.model_validate(stu)
        item.attendance_rate = rate
        out.append(item)
    return out


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> StudentOut:
    """Create a student profile with parent contact info (Admin only)."""
    student = Student(
        institute_id=user.institute_id,
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone,
        parent_name=payload.parent_name,
        parent_phone=payload.parent_phone,
        parent_email=payload.parent_email,
    )
    db.add(student)
    db.flush()

    if payload.batch_id:
        db.add(
            BatchStudent(
                batch_id=payload.batch_id,
                student_id=student.id,
                institute_id=user.institute_id,
            )
        )

    log_activity(
        db=db,
        actor=user,
        action_type="student_created",
        entity_type="student",
        entity_id=student.id,
        description=f"Added student profile for {student.name}.",
    )
    db.commit()
    db.refresh(student)
    return StudentOut.model_validate(student)


@router.post(
    "/{student_id}/call-parent",
    response_model=ParentCallOut,
    status_code=status.HTTP_201_CREATED,
)
def log_parent_call(
    student_id: str,
    payload: ParentCallCreate,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> ParentCallOut:
    """Log a Call-in Parent quick action on a student profile."""
    student = (
        db.query(Student)
        .filter(Student.id == student_id, Student.institute_id == user.institute_id)
        .first()
    )
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    phone = student.parent_phone or student.phone or "N/A"
    call_log = ParentCallLog(
        institute_id=user.institute_id,
        student_id=student.id,
        called_by=user.id,
        parent_name=student.parent_name,
        parent_phone=phone,
        outcome=payload.outcome,
        notes=payload.notes,
    )
    db.add(call_log)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="parent_call_logged",
        entity_type="student",
        entity_id=student.id,
        description=(
            f"Logged parent call for {student.name} "
            f"(Guardian: {student.parent_name or 'N/A'}, Outcome: {payload.outcome})."
        ),
    )
    notify_admins(
        db=db,
        institute_id=user.institute_id,
        event_type="parent_call_logged",
        title="Parent Outreach Logged",
        message=f"{user.full_name} logged a call with {student.name}'s parent ({payload.outcome}).",
        link_path="/dashboard/logs",
        exclude_user_id=user.id,
    )
    db.commit()
    db.refresh(call_log)
    return ParentCallOut.model_validate(call_log)


@router.get("/{student_id}/call-logs", response_model=list[ParentCallOut])
def get_parent_call_logs(
    student_id: str,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[ParentCallOut]:
    """Retrieve parent outreach history for a student."""
    logs = (
        db.query(ParentCallLog)
        .filter(
            ParentCallLog.student_id == student_id,
            ParentCallLog.institute_id == user.institute_id,
        )
        .order_by(ParentCallLog.called_at.desc())
        .all()
    )
    return [ParentCallOut.model_validate(item) for item in logs]
