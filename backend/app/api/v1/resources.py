import os
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.deps import CurrentUser, get_current_user, require_teacher_or_admin
from app.db.models import Batch, BatchStudent, Resource
from app.db.session import get_db
from app.schemas.common import ResourceOut
from app.services.event_dispatcher import log_activity, notify_batch_students

router = APIRouter(prefix="/resources", tags=["resources"])


def _to_resource_out(db: Session, res: Resource) -> ResourceOut:
    batch = db.query(Batch).filter(Batch.id == res.batch_id).first()
    return ResourceOut(
        id=res.id,
        batch_id=res.batch_id,
        batch_name=batch.name if batch else None,
        title=res.title,
        description=res.description,
        file_name=res.file_name,
        file_url=res.file_url,
        file_type=res.file_type,
        file_size_bytes=res.file_size_bytes,
        uploader_name=res.uploader_name,
        created_at=res.created_at,
    )


@router.get("", response_model=list[ResourceOut])
def list_resources(
    batch_id: str | None = Query(default=None),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ResourceOut]:
    """List learning resources scoped by role."""
    query = db.query(Resource).filter(Resource.institute_id == user.institute_id)
    if batch_id:
        query = query.filter(Resource.batch_id == batch_id)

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
        if not enr_ids:
            return []
        query = query.filter(Resource.batch_id.in_(enr_ids))
    elif user.role == "teacher":
        assigned_ids = [
            b.id
            for b in db.query(Batch)
            .filter(
                Batch.institute_id == user.institute_id,
                (Batch.teacher_profile_id == user.id)
                | (Batch.teacher_id == (user.teacher_id or "")),
            )
            .all()
        ]
        query = query.filter(Resource.batch_id.in_(assigned_ids or ["__none__"]))

    items = query.order_by(Resource.created_at.desc()).all()
    return [_to_resource_out(db, r) for r in items]


@router.post("", response_model=ResourceOut, status_code=status.HTTP_201_CREATED)
async def upload_resource(
    batch_id: str = Form(...),
    title: str = Form(...),
    description: str | None = Form(default=None),
    file: UploadFile = File(...),
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> ResourceOut:
    """Upload a learning resource file for a batch."""
    batch = (
        db.query(Batch)
        .filter(Batch.id == batch_id, Batch.institute_id == user.institute_id)
        .first()
    )
    if not batch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found")

    if user.role == "teacher" and batch.teacher_profile_id != user.id:
        if batch.teacher_id != user.teacher_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Teachers can only upload resources to assigned batches",
            )

    settings = get_settings()
    upload_root = Path(settings.upload_dir)
    upload_root.mkdir(parents=True, exist_ok=True)

    original_name = os.path.basename(file.filename or "resource.bin")
    safe_name = f"{uuid.uuid4()}_{original_name}"
    dest_path = upload_root / safe_name

    content = await file.read()
    dest_path.write_bytes(content)

    resource = Resource(
        institute_id=user.institute_id,
        batch_id=batch.id,
        title=title.strip(),
        description=description,
        file_name=original_name,
        file_url=f"/api/v1/resources/file/{safe_name}",
        file_type=file.content_type or "application/octet-stream",
        file_size_bytes=len(content),
        uploaded_by=user.id,
        uploader_name=user.full_name,
    )
    db.add(resource)
    db.flush()

    log_activity(
        db=db,
        actor=user,
        action_type="resource_uploaded",
        entity_type="resource",
        entity_id=resource.id,
        description=f"Uploaded resource '{resource.title}' ({original_name}) to {batch.name}.",
    )
    notify_batch_students(
        db=db,
        institute_id=user.institute_id,
        batch_id=batch.id,
        event_type="resource_uploaded",
        title=f"New Resource: {batch.name}",
        message=f"{user.full_name} uploaded '{resource.title}'.",
        link_path="/dashboard/resources",
    )
    db.commit()
    db.refresh(resource)
    return _to_resource_out(db, resource)


@router.get("/file/{stored_name}")
def download_resource_file(
    stored_name: str,
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    """Download a stored resource file if authorized."""
    safe_name = os.path.basename(stored_name)
    resource = (
        db.query(Resource)
        .filter(
            Resource.institute_id == user.institute_id,
            Resource.file_url.endswith(f"/{safe_name}"),
        )
        .first()
    )
    if not resource:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")

    if user.role == "student":
        enrolled = (
            db.query(BatchStudent)
            .filter(
                BatchStudent.batch_id == resource.batch_id,
                (BatchStudent.student_profile_id == user.id)
                | (BatchStudent.student_id == (user.student_id or "")),
            )
            .first()
        )
        if not enrolled:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enrolled in this batch",
            )

    settings = get_settings()
    file_path = Path(settings.upload_dir) / safe_name
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing on disk")
    return FileResponse(path=str(file_path), filename=resource.file_name)


@router.delete("/{resource_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resource(
    resource_id: str,
    user: CurrentUser = Depends(require_teacher_or_admin),
    db: Session = Depends(get_db),
) -> None:
    """Delete a learning resource (Admin or uploader teacher)."""
    resource = (
        db.query(Resource)
        .filter(Resource.id == resource_id, Resource.institute_id == user.institute_id)
        .first()
    )
    if not resource:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")

    if user.role == "teacher" and resource.uploaded_by != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Teachers can only delete their own uploaded resources",
        )

    title = resource.title
    db.delete(resource)
    log_activity(
        db=db,
        actor=user,
        action_type="resource_deleted",
        entity_type="resource",
        entity_id=resource_id,
        description=f"Deleted resource '{title}'.",
    )
    db.commit()
