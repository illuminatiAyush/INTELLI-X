from datetime import date
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user
from app.db.models import (
    AttendanceRecord,
    AttendanceSession,
    Batch,
    BatchStudent,
    LectureSession,
    Student,
)
from app.db.session import get_db
from app.schemas.common import AnalyticsSummaryOut

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummaryOut)
def get_analytics_summary(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsSummaryOut:
    """Compute role-scoped attendance analytics."""
    today = date.today()

    if user.role == "student":
        enr_batch_ids = [
            e.batch_id
            for e in db.query(BatchStudent)
            .filter(
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or ""))
            )
            .all()
        ]
        batches = (
            db.query(Batch)
            .filter(Batch.id.in_(enr_batch_ids or ["__none__"]))
            .all()
        )
        records = (
            db.query(AttendanceRecord)
            .filter(AttendanceRecord.student_id == (user.student_id or ""))
            .all()
        )
        total = len(records)
        attended = sum(1 for r in records if r.status in {"present", "late"})
        rate = round((attended / total) * 100.0, 1) if total else 0.0

        breakdown: list[dict[str, Any]] = []
        for b in batches:
            b_recs = [r for r in records if r.batch_id == b.id]
            b_att = sum(1 for r in b_recs if r.status in {"present", "late"})
            b_rate = round((b_att / len(b_recs)) * 100.0, 1) if b_recs else 0.0
            breakdown.append(
                {
                    "batch_id": b.id,
                    "batch_name": b.name,
                    "subject": b.subject,
                    "attendance_rate": b_rate,
                    "sessions": len(b_recs),
                }
            )

        today_lecs = (
            db.query(LectureSession)
            .filter(
                LectureSession.batch_id.in_(enr_batch_ids or ["__none__"]),
                LectureSession.scheduled_date == today,
            )
            .all()
        )
        return AnalyticsSummaryOut(
            total_students=1,
            active_batches=sum(1 for b in batches if not b.is_archived),
            archived_batches=sum(1 for b in batches if b.is_archived),
            total_lectures=len(today_lecs),
            completed_sessions_today=sum(1 for x in today_lecs if x.status == "finished"),
            total_sessions_today=len(today_lecs),
            avg_attendance_today=rate,
            overall_attendance_rate=rate,
            low_attendance_count=1 if total > 0 and rate < 75.0 else 0,
            batch_breakdown=breakdown,
        )

    # Admin or Teacher
    batch_query = db.query(Batch).filter(Batch.institute_id == user.institute_id)
    if user.role == "teacher":
        batch_query = batch_query.filter(
            (Batch.teacher_profile_id == user.id)
            | (Batch.teacher_id == (user.teacher_id or ""))
        )
    all_batches = batch_query.all()
    active_batches = [b for b in all_batches if not b.is_archived]
    archived_batches = [b for b in all_batches if b.is_archived]
    batch_ids = [b.id for b in active_batches]

    total_students = (
        db.query(Student).filter(Student.institute_id == user.institute_id).count()
        if user.role == "admin"
        else db.query(BatchStudent)
        .filter(BatchStudent.batch_id.in_(batch_ids or ["__none__"]))
        .count()
    )

    lectures = (
        db.query(LectureSession)
        .filter(
            LectureSession.institute_id == user.institute_id,
            LectureSession.batch_id.in_(batch_ids or ["__none__"]),
        )
        .all()
    )
    today_lecs = [lec for lec in lectures if lec.scheduled_date == today]
    today_lec_ids = [lec.id for lec in today_lecs]
    completed_today = (
        db.query(AttendanceSession)
        .filter(AttendanceSession.lecture_id.in_(today_lec_ids or ["__none__"]))
        .count()
    )

    attended_expr = func.sum(
        case((AttendanceRecord.status.in_(["present", "late"]), 1), else_=0)
    )
    total_expr = func.count(AttendanceRecord.id)

    batch_stats_rows = (
        db.query(
            AttendanceRecord.batch_id,
            total_expr.label("total"),
            attended_expr.label("attended"),
        )
        .filter(
            AttendanceRecord.institute_id == user.institute_id,
            AttendanceRecord.batch_id.in_(batch_ids or ["__none__"]),
        )
        .group_by(AttendanceRecord.batch_id)
        .all()
    )
    batch_stat_map = {
        bid: (int(total or 0), int(att or 0))
        for bid, total, att in batch_stats_rows
    }
    grand_total = sum(v[0] for v in batch_stat_map.values())
    grand_attended = sum(v[1] for v in batch_stat_map.values())
    overall_rate = round((grand_attended / grand_total) * 100.0, 1) if grand_total else 0.0

    today_row = (
        db.query(total_expr, attended_expr)
        .filter(
            AttendanceRecord.institute_id == user.institute_id,
            AttendanceRecord.lecture_id.in_(today_lec_ids or ["__none__"]),
        )
        .first()
    )
    today_total = int(today_row[0] or 0) if today_row else 0
    today_att = int(today_row[1] or 0) if today_row else 0
    today_rate = round((today_att / today_total) * 100.0, 1) if today_total else overall_rate

    breakdown = []
    for b in active_batches:
        b_total, b_att = batch_stat_map.get(b.id, (0, 0))
        b_rate = round((b_att / b_total) * 100.0, 1) if b_total else 0.0
        breakdown.append(
            {
                "batch_id": b.id,
                "batch_name": b.name,
                "subject": b.subject,
                "attendance_rate": b_rate,
                "sessions": b_total,
            }
        )

    low_rows = (
        db.query(AttendanceRecord.student_id)
        .filter(
            AttendanceRecord.institute_id == user.institute_id,
            AttendanceRecord.batch_id.in_(batch_ids or ["__none__"]),
        )
        .group_by(AttendanceRecord.batch_id, AttendanceRecord.student_id)
        .having((attended_expr * 100.0 / total_expr) < 75.0)
        .all()
    )
    low_students = {row[0] for row in low_rows}

    return AnalyticsSummaryOut(
        total_students=total_students,
        active_batches=len(active_batches),
        archived_batches=len(archived_batches),
        total_lectures=len(lectures),
        completed_sessions_today=completed_today,
        total_sessions_today=len(today_lecs),
        avg_attendance_today=today_rate,
        overall_attendance_rate=overall_rate,
        low_attendance_count=len(low_students),
        batch_breakdown=breakdown,
    )
