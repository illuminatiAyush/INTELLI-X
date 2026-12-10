from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user, require_teacher_or_admin
from app.db.models import Batch, BatchStudent, Notice
from app.db.session import get_db
from app.schemas.common import NoticeCreate, NoticeOut
from app.services.event_dispatcher import log_activity, notify_batch_students

router = APIRouter(prefix="/notices", tags=["notices"])


def _to_notice_out(db: Session, notice: Notice) -> NoticeOut:
    batch_name = "All Batches"
    if notice.batch_id:
        batch = db.query(Batch).filter(Batch.id == notice.batch_id).first()
        if batch:
            batch_name = batch.name
    return NoticeOut(
        id=notice.id,
        batch_id=notice.batch_id,
        batch_name=batch_name,
        title=notice.title,
        content=notice.content,
        is_urgent=notice.is_urgent,
        is_pinned=notice.is_pinned,
        author_name=notice.author_name,
        created_at=notice.created_at,
    )


@router.get("", response_model=list[NoticeOut])
def list_notices(
    batch_id: str | None = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NoticeOut]:
    """List notices visible to the authenticated user."""
    query = db.query(Notice).filter(Notice.institute_id == user.institute_id)
    if batch_id:
        query = query.filter((Notice.batch_id == batch_id) | (Notice.batch_id.is_(None)))

    if user.role == "student":
        enr_ids = [
            row.batch_id
            for row in db.query(BatchStudent)
            .filter(
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or ""))
            )
            .all()
        ]
        query = query.filter(
            Notice.batch_id.is_(None) | Notice.batch_id.in_(enr_ids or ["__none__"])
        )

    notices = query.order_by(Notice.is_pinned.desc(), Notice.created_at.desc()).all()
    batch_ids = list({n.batch_id for n in notices if n.batch_id})
    batch_name_map = (
        {
            b.id: b.name
            for b in db.query(Batch.id, Batch.name).filter(Batch.id.in_(batch_ids)).all()
        }
        if batch_ids
        else {}
    )
    return [
        NoticeOut(
            id=n.id,
            batch_id=n.batch_id,
            batch_name=(
                batch_name_map.get(n.batch_id, "All Batches") if n.batch_id else "All Batches"
            ),
            title=n.title,
            content=n.content,
            is_urgent=n.is_urgent,
            is_pinned=n.is_pinned,
            author_name=n.author_name,
            created_at=n.created_at,
        )
        for n in notices
    ]


@router.post("", response_model=NoticeOut, status_code=status.HTTP_201_CREATED)
def create_notice(
    payload: NoticeCreate,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> NoticeOut:
    """Publish a batch or institute-wide notice and trigger notifications."""
    batch_name = "All Batches"
    if payload.batch_id:
        batch = (
            db.query(Batch)
            .filter(Batch.id == payload.batch_id, Batch.institute_id == user.institute_id)
            .first()
        )
        if not batch:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")
        if user.role == "teacher" and batch.teacher_profile_id != user.id:
            if batch.teacher_id != user.teacher_id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Teachers can only publish notices to assigned batches",
                )
        batch_name = batch.name

    notice = Notice(
        institute_id=user.institute_id,
        batch_id=payload.batch_id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        is_urgent=payload.is_urgent,
        is_pinned=payload.is_pinned,
        author_id=user.id,
        author_name=user.full_name,
    )
    db.add(notice)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="notice_published",
        entity_type="notice",
        entity_id=notice.id,
        description=f"Published notice '{notice.title}' to {batch_name}.",
    )
    notify_batch_students(
        db=db,
        institute_id=user.institute_id,
        batch_id=payload.batch_id,
        event_type="notice_published",
        title=f"{'URGENT: ' if payload.is_urgent else ''}{notice.title}",
        message=notice.content[:140],
        link_path="/dashboard/notices",
    )
    db.commit()
    db.refresh(notice)
    return _to_notice_out(db, notice)
