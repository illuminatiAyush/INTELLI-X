from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user, require_teacher_or_admin
from app.db.models import (
    AttendanceAuditEntry,
    AttendanceRecord,
    AttendanceSession,
    Batch,
    BatchStudent,
    LectureSession,
    Student,
)
from app.db.session import get_db
from app.schemas.common import (
    AttendanceAuditOut,
    AttendanceRecordOut,
    LowAttendanceStudentOut,
    MarkAttendanceRequest,
)
from app.services.event_dispatcher import log_activity, notify_admins, notify_users

router = APIRouter(prefix="/attendance", tags=["attendance"])


def _can_access_lecture(db: Session, user: CurrentUser, lecture: LectureSession) -> bool:
    if lecture.institute_id != user.institute_id:
        return False
    if user.role == "admin":
        return True
    if user.role == "teacher":
        if lecture.teacher_profile_id == user.id:
            return True
        batch = db.query(Batch).filter(Batch.id == lecture.batch_id).first()
        return bool(
            batch
            and (
                batch.teacher_profile_id == user.id
                or (user.teacher_id and batch.teacher_id == user.teacher_id)
            )
        )
    return False


@router.get("/lectures/{lecture_id}", response_model=list[AttendanceRecordOut])
def get_lecture_attendance(
    lecture_id: str,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AttendanceRecordOut]:
    """Fetch attendance records for a lecture (students only see their own record)."""
    lecture = (
        db.query(LectureSession)
        .filter(
            LectureSession.id == lecture_id,
            LectureSession.institute_id == user.institute_id,
        )
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found")

    query = db.query(AttendanceRecord).filter(AttendanceRecord.lecture_id == lecture_id)
    if user.role == "student":
        if not user.student_id:
            return []
        query = query.filter(AttendanceRecord.student_id == user.student_id)
    elif not _can_access_lecture(db, user, lecture):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view attendance for this lecture",
        )

    records = query.all()
    student_ids = list({r.student_id for r in records})
    student_map = (
        {
            s.id: s.name
            for s in db.query(Student.id, Student.name).filter(Student.id.in_(student_ids)).all()
        }
        if student_ids
        else {}
    )
    return [
        AttendanceRecordOut(
            id=r.id,
            lecture_id=r.lecture_id,
            batch_id=r.batch_id,
            student_id=r.student_id,
            student_name=student_map.get(r.student_id),
            status=r.status,  # type: ignore[arg-type]
            remarks=r.remarks,
            marked_by=r.marked_by,
            edited_by=r.edited_by,
            edit_count=r.edit_count,
            updated_at=r.updated_at,
        )
        for r in records
    ]


@router.post("/lectures/{lecture_id}/mark", response_model=list[AttendanceRecordOut])
def mark_lecture_attendance(
    lecture_id: str,
    payload: MarkAttendanceRequest,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[AttendanceRecordOut]:
    """Mark or traceably edit lecture-based attendance (present, absent, late)."""
    lecture = (
        db.query(LectureSession)
        .filter(
            LectureSession.id == lecture_id,
            LectureSession.institute_id == user.institute_id,
        )
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found")

    if not _can_access_lecture(db, user, lecture):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Teachers can only mark attendance for assigned lectures",
        )

    session = (
        db.query(AttendanceSession).filter(AttendanceSession.lecture_id == lecture.id).first()
    )
    is_edit = session is not None
    if not session:
        session = AttendanceSession(
            institute_id=user.institute_id,
            lecture_id=lecture.id,
            batch_id=lecture.batch_id,
            marked_by=user.id,
        )
        db.add(session)
        db.flush()
    else:
        session.last_edited_by = user.id
        session.last_edited_at = datetime.now(UTC)
        if payload.edit_reason:
            session.edit_reason = payload.edit_reason

    enrolled_ids = {
        row.student_id
        for row in db.query(BatchStudent).filter(BatchStudent.batch_id == lecture.batch_id).all()
    }

    present_count = 0
    absent_count = 0
    late_count = 0
    edited_entries: list[str] = []
    absent_profile_ids: list[str] = []

    for item in payload.records:
        if item.student_id not in enrolled_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Student {item.student_id} is not enrolled in this batch",
            )
        if item.status == "present":
            present_count += 1
        elif item.status == "late":
            late_count += 1
        else:
            absent_count += 1

        existing = (
            db.query(AttendanceRecord)
            .filter(
                AttendanceRecord.lecture_id == lecture.id,
                AttendanceRecord.student_id == item.student_id,
            )
            .first()
        )
        if existing:
            if existing.status != item.status or existing.remarks != item.remarks:
                prev_status = existing.status
                existing.status = item.status
                existing.remarks = item.remarks
                existing.edited_by = user.id
                existing.edit_count += 1
                edited_entries.append(f"{item.student_id}:{prev_status}->{item.status}")
                db.add(
                    AttendanceAuditEntry(
                        institute_id=user.institute_id,
                        lecture_id=lecture.id,
                        student_id=item.student_id,
                        editor_id=user.id,
                        editor_name=user.full_name,
                        previous_status=prev_status,
                        new_status=item.status,
                        reason=payload.edit_reason,
                    )
                )
        else:
            db.add(
                AttendanceRecord(
                    institute_id=user.institute_id,
                    session_id=session.id,
                    lecture_id=lecture.id,
                    batch_id=lecture.batch_id,
                    student_id=item.student_id,
                    status=item.status,
                    remarks=item.remarks,
                    marked_by=user.id,
                )
            )
            db.add(
                AttendanceAuditEntry(
                    institute_id=user.institute_id,
                    lecture_id=lecture.id,
                    student_id=item.student_id,
                    editor_id=user.id,
                    editor_name=user.full_name,
                    previous_status=None,
                    new_status=item.status,
                    reason="Initial roll-call",
                )
            )

        if item.status == "absent":
            stu = db.query(Student).filter(Student.id == item.student_id).first()
            if stu and stu.profile_id:
                absent_profile_ids.append(stu.profile_id)

    action_type = "attendance_edited" if is_edit else "attendance_marked"
    desc = (
        f"{'Edited' if is_edit else 'Marked'} attendance for '{lecture.title}': "
        f"{present_count} present, {late_count} late, {absent_count} absent."
    )
    if payload.edit_reason:
        desc += f" Reason: {payload.edit_reason}"

    log_activity(
        db=db,
        actor=user,
        action_type=action_type,
        entity_type="lecture",
        entity_id=lecture.id,
        description=desc,
        metadata={"edited_entries": edited_entries, "reason": payload.edit_reason},
    )

    if absent_profile_ids:
        notify_users(
            db=db,
            institute_id=user.institute_id,
            user_ids=absent_profile_ids,
            event_type="attendance_absent",
            title="Absence Recorded",
            message=f"You were marked absent for '{lecture.title}' on {lecture.scheduled_date}.",
            link_path="/dashboard/attendance",
        )

    if user.role == "teacher":
        notify_admins(
            db=db,
            institute_id=user.institute_id,
            event_type=action_type,
            title=f"Attendance {'Updated' if is_edit else 'Submitted'}",
            message=(
                f"{user.full_name} {'edited' if is_edit else 'marked'} "
                f"attendance for {lecture.title}."
            ),
            link_path="/dashboard/logs",
            exclude_user_id=user.id,
        )

    db.commit()
    return get_lecture_attendance(lecture_id=lecture_id, user=user, db=db)


@router.get("/lectures/{lecture_id}/history", response_model=list[AttendanceAuditOut])
def get_lecture_attendance_history(
    lecture_id: str,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[AttendanceAuditOut]:
    """Return traceable audit entries for every attendance mark/edit on a lecture."""
    lecture = (
        db.query(LectureSession)
        .filter(
            LectureSession.id == lecture_id,
            LectureSession.institute_id == user.institute_id,
        )
        .first()
    )
    if not lecture:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lecture not found")
    if not _can_access_lecture(db, user, lecture):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to view audit history for this lecture",
        )

    entries = (
        db.query(AttendanceAuditEntry)
        .filter(AttendanceAuditEntry.lecture_id == lecture_id)
        .order_by(AttendanceAuditEntry.edited_at.desc())
        .all()
    )
    student_ids = list({e.student_id for e in entries})
    student_map = (
        {
            s.id: s.name
            for s in db.query(Student.id, Student.name).filter(Student.id.in_(student_ids)).all()
        }
        if student_ids
        else {}
    )
    return [
        AttendanceAuditOut(
            id=entry.id,
            lecture_id=entry.lecture_id,
            student_id=entry.student_id,
            student_name=student_map.get(entry.student_id),
            editor_name=entry.editor_name,
            previous_status=entry.previous_status,
            new_status=entry.new_status,
            reason=entry.reason,
            edited_at=entry.edited_at,
        )
        for entry in entries
    ]


@router.get("/my", response_model=list[AttendanceRecordOut])
def get_my_attendance(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AttendanceRecordOut]:
    """Return authenticated student's own attendance history."""
    if not user.student_id:
        return []
    records = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.student_id == user.student_id)
        .order_by(AttendanceRecord.created_at.desc())
        .all()
    )
    return [
        AttendanceRecordOut(
            id=r.id,
            lecture_id=r.lecture_id,
            batch_id=r.batch_id,
            student_id=r.student_id,
            student_name=user.full_name,
            status=r.status,  # type: ignore[arg-type]
            remarks=r.remarks,
            marked_by=r.marked_by,
            edited_by=r.edited_by,
            edit_count=r.edit_count,
            updated_at=r.updated_at,
        )
        for r in records
    ]


@router.get("/watchlist", response_model=list[LowAttendanceStudentOut])
def get_low_attendance_watchlist(
    threshold: float = Query(default=75.0, ge=0.0, le=100.0),
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> list[LowAttendanceStudentOut]:
    """Identify students whose attendance falls below threshold using single SQL GROUP BY."""
    attended_expr = func.sum(
        case((AttendanceRecord.status.in_(["present", "late"]), 1), else_=0)
    )
    total_expr = func.count(AttendanceRecord.id)

    query = (
        db.query(
            Student.id,
            Student.name,
            Student.parent_name,
            Student.parent_phone,
            Batch.id,
            Batch.name,
            total_expr.label("total_sessions"),
            attended_expr.label("attended_sessions"),
        )
        .join(BatchStudent, BatchStudent.student_id == Student.id)
        .join(Batch, Batch.id == BatchStudent.batch_id)
        .join(
            AttendanceRecord,
            (AttendanceRecord.batch_id == Batch.id) & (AttendanceRecord.student_id == Student.id),
        )
        .filter(Batch.institute_id == user.institute_id, Batch.is_archived.is_(False))
    )
    if user.role == "teacher":
        query = query.filter(
            (Batch.teacher_profile_id == user.id)
            | (Batch.teacher_id == (user.teacher_id or ""))
        )

    rows = (
        query.group_by(
            Student.id,
            Student.name,
            Student.parent_name,
            Student.parent_phone,
            Batch.id,
            Batch.name,
        )
        .having(total_expr > 0)
        .all()
    )

    watchlist: list[LowAttendanceStudentOut] = []
    for stu_id, stu_name, p_name, p_phone, batch_id, batch_name, total, attended in rows:
        total_i = int(total or 0)
        attended_i = int(attended or 0)
        if total_i == 0:
            continue
        rate = round((attended_i / total_i) * 100.0, 1)
        if rate < threshold:
            watchlist.append(
                LowAttendanceStudentOut(
                    student_id=stu_id,
                    student_name=stu_name,
                    batch_id=batch_id,
                    batch_name=batch_name,
                    attendance_rate=rate,
                    total_sessions=total_i,
                    attended_sessions=attended_i,
                    missed_sessions=total_i - attended_i,
                    parent_name=p_name,
                    parent_phone=p_phone,
                )
            )

    watchlist.sort(key=lambda x: x.attendance_rate)
    return watchlist
