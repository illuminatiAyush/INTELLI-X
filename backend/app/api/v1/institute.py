from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.deps import CurrentUser, get_current_user, require_admin
from app.db.models import Institute
from app.db.session import get_db
from app.schemas.common import InstituteOut, InstituteUpdate
from app.services.event_dispatcher import log_activity

router = APIRouter(prefix="/institute", tags=["institute"])


@router.get("", response_model=InstituteOut)
def get_institute_settings(
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InstituteOut:
    """Fetch single-institute profile settings."""
    inst = db.query(Institute).filter(Institute.id == user.institute_id).first()
    if not inst:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Institute not found")
    return InstituteOut.model_validate(inst)


@router.patch("", response_model=InstituteOut)
def update_institute_settings(
    payload: InstituteUpdate,
    user: CurrentUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> InstituteOut:
    """Update institute settings (Admin only)."""
    inst = db.query(Institute).filter(Institute.id == user.institute_id).first()
    if not inst:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Institute not found")

    if payload.name is not None:
        inst.name = payload.name.strip()
    if payload.owner_name is not None:
        inst.owner_name = payload.owner_name.strip()
    if payload.email is not None:
        inst.email = payload.email.strip()
    if payload.phone is not None:
        inst.phone = payload.phone.strip()

    log_activity(
        db=db,
        actor=user,
        action_type="institute_updated",
        entity_type="institute",
        entity_id=inst.id,
        description=f"Updated institute settings for {inst.name}.",
    )
    db.commit()
    db.refresh(inst)
    return InstituteOut.model_validate(inst)
