from typing import Any

from sqlalchemy.orm import Session

from app.core.deps import CurrentUser
from app.db.models import ActivityLog, BatchStudent, Notification, Profile, Student


def log_activity(
    db: Session,
    actor: CurrentUser,
    action_type: str,
    entity_type: str,
    entity_id: str | None,
    description: str,
    metadata: dict[str, Any] | None = None,
) -> ActivityLog:
    """Append an immutable entry to the institute ActivityLog."""
    entry = ActivityLog(
        institute_id=actor.institute_id,
        actor_id=actor.id,
        actor_name=actor.full_name,
        actor_role=actor.role,
        action_type=action_type,
        entity_type=entity_type,
        entity_id=entity_id,
        description=description,
        metadata_json=metadata or {},
    )
    db.add(entry)
    return entry


def notify_users(
    db: Session,
    institute_id: str,
    user_ids: list[str],
    event_type: str,
    title: str,
    message: str,
    link_path: str | None = None,
) -> list[Notification]:
    """Create event-driven notifications for each unique user profile ID."""
    created: list[Notification] = []
    seen: set[str] = set()
    for uid in user_ids:
        if not uid or uid in seen:
            continue
        seen.add(uid)
        notif = Notification(
            institute_id=institute_id,
            user_id=uid,
            event_type=event_type,
            title=title,
            message=message,
            link_path=link_path,
        )
        db.add(notif)
        created.append(notif)
    return created


def notify_batch_students(
    db: Session,
    institute_id: str,
    batch_id: str | None,
    event_type: str,
    title: str,
    message: str,
    link_path: str | None = None,
) -> list[Notification]:
    """Dispatch notifications to students enrolled in a batch (or all institute students)."""
    if batch_id:
        enrollments = (
            db.query(BatchStudent)
            .filter(BatchStudent.batch_id == batch_id, BatchStudent.institute_id == institute_id)
            .all()
        )
        profile_ids: list[str] = []
        for enr in enrollments:
            if enr.student_profile_id:
                profile_ids.append(enr.student_profile_id)
            else:
                stu = db.query(Student).filter(Student.id == enr.student_id).first()
                if stu and stu.profile_id:
                    profile_ids.append(stu.profile_id)
    else:
        students = (
            db.query(Profile)
            .filter(Profile.institute_id == institute_id, Profile.role == "student")
            .all()
        )
        profile_ids = [s.id for s in students]

    return notify_users(
        db=db,
        institute_id=institute_id,
        user_ids=profile_ids,
        event_type=event_type,
        title=title,
        message=message,
        link_path=link_path,
    )


def notify_admins(
    db: Session,
    institute_id: str,
    event_type: str,
    title: str,
    message: str,
    link_path: str | None = None,
    exclude_user_id: str | None = None,
) -> list[Notification]:
    """Notify all institute admins of operational events."""
    admins = (
        db.query(Profile)
        .filter(Profile.institute_id == institute_id, Profile.role == "admin")
        .all()
    )
    user_ids = [a.id for a in admins if a.id != exclude_user_id]
    return notify_users(
        db=db,
        institute_id=institute_id,
        user_ids=user_ids,
        event_type=event_type,
        title=title,
        message=message,
        link_path=link_path,
    )
