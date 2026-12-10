from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.v1.activity_logs import list_activity_logs
from app.api.v1.analytics import get_analytics_summary
from app.api.v1.attendance import get_low_attendance_watchlist
from app.api.v1.lectures import _to_lecture_out, list_lectures
from app.api.v1.notices import list_notices
from app.core.deps import CurrentUser, get_current_user
from app.db.models import AttendanceSession, Institute, Notification
from app.db.session import get_db
from app.schemas.common import DashboardOverviewOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/overview", response_model=DashboardOverviewOut)
def get_dashboard_overview(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardOverviewOut:
    """Return a single aggregated, strictly role-scoped dashboard payload."""
    inst = db.query(Institute).filter(Institute.id == user.institute_id).first()
    inst_name = inst.name if inst else "Eskolaria Academy"

    summary = get_analytics_summary(user=user, db=db)
    all_lectures = list_lectures(batch_id=None, user=user, db=db)
    today = date.today()

    todays_lectures = [lec for lec in all_lectures if lec.scheduled_date == today]
    if not todays_lectures:
        todays_lectures = all_lectures[:4]

    pending_lectures = []
    if user.role in {"admin", "teacher"}:
        marked_ids = {
            row.lecture_id
            for row in db.query(AttendanceSession)
            .filter(AttendanceSession.institute_id == user.institute_id)
            .all()
        }
        for lec in all_lectures:
            if lec.id not in marked_ids and lec.status != "cancelled":
                pending_lectures.append(lec)

    watchlist = (
        get_low_attendance_watchlist(threshold=75.0, user=user, db=db)
        if user.role in {"admin", "teacher"}
        else []
    )
    recent_activity = (
        list_activity_logs(limit=6, user=user, db=db)
        if user.role == "admin"
        else []
    )
    recent_notices = list_notices(batch_id=None, user=user, db=db)[:3]
    unread_count = (
        db.query(Notification)
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .count()
    )

    return DashboardOverviewOut(
        role=user.role,
        institute_name=inst_name,
        summary=summary,
        todays_lectures=todays_lectures[:8],
        pending_attendance_lectures=pending_lectures[:6],
        low_attendance_watchlist=watchlist,
        recent_activity=recent_activity,
        recent_notices=recent_notices,
        unread_notifications=unread_count,
    )


# Export helper to silence any unused warning while keeping clean reuse
_ = _to_lecture_out
