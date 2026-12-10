from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, require_admin
from app.db.models import ActivityLog
from app.db.session import get_db
from app.schemas.common import ActivityLogOut

router = APIRouter(prefix="/activity-logs", tags=["activity-logs"])


@router.get("", response_model=list[ActivityLogOut])
def list_activity_logs(
    limit: int = Query(default=50, ge=1, le=200),
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[ActivityLogOut]:
    """Return the immutable institute ActivityLog audit trail (Admin only)."""
    logs = (
        db.query(ActivityLog)
        .filter(ActivityLog.institute_id == user.institute_id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return [ActivityLogOut.model_validate(item) for item in logs]
