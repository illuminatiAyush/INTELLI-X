from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user
from app.db.models import (
    AttendanceRecord,
    Batch,
    BatchStudent,
    Institute,
    LectureSession,
    ParentCallLog,
    Student,
)
from app.db.session import get_db
from app.services.event_dispatcher import log_activity
from app.utils.pdf_generator import generate_student_attendance_pdf

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/students/{student_id}/pdf")
def download_student_pdf_report(
    student_id: str,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Generate and stream an in-depth PDF attendance dossier for a student."""
    student = (
        db.query(Student)
        .filter(Student.id == student_id, Student.institute_id == user.institute_id)
        .first()
    )
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    if user.role == "student" and student.id != user.student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students may only download their own attendance report",
        )

    if user.role == "teacher":
        teacher_batch_ids = {
            b.id
            for b in db.query(Batch)
            .filter(
                Batch.institute_id == user.institute_id,
                (Batch.teacher_profile_id == user.id)
                | (Batch.teacher_id == (user.teacher_id or "")),
            )
            .all()
        }
        enrolled = (
            db.query(BatchStudent)
            .filter(
                BatchStudent.student_id == student.id,
                BatchStudent.batch_id.in_(teacher_batch_ids or {"__none__"}),
            )
            .first()
        )
        if not enrolled:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Student is not in your assigned batches",
            )

    institute = db.query(Institute).filter(Institute.id == user.institute_id).first()
    institute_name = institute.name if institute else "Eskolaria Academy"

    records = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.student_id == student.id)
        .order_by(AttendanceRecord.created_at.desc())
        .all()
    )
    total = len(records)
    present = sum(1 for r in records if r.status == "present")
    late = sum(1 for r in records if r.status == "late")
    absent = sum(1 for r in records if r.status == "absent")
    rate = round(((present + late) / total) * 100.0, 1) if total else 0.0

    enrollments = (
        db.query(BatchStudent).filter(BatchStudent.student_id == student.id).all()
    )
    batch_breakdown = []
    for enr in enrollments:
        batch = db.query(Batch).filter(Batch.id == enr.batch_id).first()
        if not batch:
            continue
        b_recs = [r for r in records if r.batch_id == batch.id]
        b_att = sum(1 for r in b_recs if r.status in {"present", "late"})
        b_rate = round((b_att / len(b_recs)) * 100.0, 1) if b_recs else 0.0
        batch_breakdown.append(
            {
                "batch_name": batch.name,
                "subject": batch.subject,
                "attended": b_att,
                "total": len(b_recs),
                "rate": b_rate,
            }
        )

    session_logs = []
    for r in records:
        lec = db.query(LectureSession).filter(LectureSession.id == r.lecture_id).first()
        batch = db.query(Batch).filter(Batch.id == r.batch_id).first()
        session_logs.append(
            {
                "date": str(lec.scheduled_date) if lec else "-",
                "batch_name": batch.name if batch else "-",
                "lecture_title": lec.title if lec else "Session",
                "status": r.status,
                "remarks": r.remarks,
            }
        )

    calls = (
        db.query(ParentCallLog)
        .filter(ParentCallLog.student_id == student.id)
        .order_by(ParentCallLog.called_at.desc())
        .all()
    )
    parent_calls = [
        {
            "called_at": c.called_at.isoformat(),
            "parent_name": c.parent_name,
            "outcome": c.outcome,
            "notes": c.notes,
        }
        for c in calls
    ]

    pdf_bytes = generate_student_attendance_pdf(
        institute_name=institute_name,
        student_data={
            "name": student.name,
            "email": student.email,
            "phone": student.phone,
            "parent_name": student.parent_name,
            "parent_phone": student.parent_phone,
            "enrollment_no": student.enrollment_no,
        },
        summary={
            "attendance_rate": rate,
            "total_sessions": total,
            "present_count": present,
            "late_count": late,
            "absent_count": absent,
        },
        batch_breakdown=batch_breakdown,
        session_logs=session_logs,
        parent_calls=parent_calls,
    )

    log_activity(
        db=db,
        actor=user,
        action_type="report_downloaded",
        entity_type="student",
        entity_id=student.id,
        description=f"Downloaded in-depth PDF attendance report for {student.name}.",
    )
    db.commit()

    safe_filename = f"{student.name.replace(' ', '_')}_Attendance_Report.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_filename}"'},
    )
