from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: Literal["admin", "teacher", "student"]
    institute_id: str
    teacher_id: str | None = None
    student_id: str | None = None


class ActivateAccountRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=32)
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class ActivateAccountResponse(BaseModel):
    activated: bool
    access_token: str
    user: UserOut


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=200)
    phone: str | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=6, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class InviteCreateRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    full_name: str = Field(min_length=2, max_length=200)
    role: Literal["admin", "teacher", "student"]
    batch_id: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None


class InviteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    code: str
    email: str
    role: str
    full_name: str
    batch_id: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    used_at: datetime | None = None
    created_at: datetime


class TeacherCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str
    phone: str | None = None
    specialization: str | None = None


class TeacherOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    profile_id: str | None = None
    name: str
    email: str
    phone: str | None = None
    specialization: str | None = None
    batch_count: int = 0
    created_at: datetime


class InstituteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    owner_name: str | None = None
    email: str | None = None
    phone: str | None = None
    join_code: str


class InstituteUpdate(BaseModel):
    name: str | None = None
    owner_name: str | None = None
    email: str | None = None
    phone: str | None = None


class BatchCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    subject: str = Field(min_length=2, max_length=120)
    teacher_id: str | None = None
    max_uses: int = -1


class BatchUpdate(BaseModel):
    name: str | None = None
    subject: str | None = None
    teacher_id: str | None = None
    is_archived: bool | None = None


class BatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    institute_id: str
    name: str
    subject: str
    teacher_id: str | None = None
    teacher_profile_id: str | None = None
    teacher_name: str | None = None
    join_code: str
    max_uses: int
    is_archived: bool
    archived_at: datetime | None = None
    student_count: int = 0
    created_at: datetime


class EnrollStudentRequest(BaseModel):
    student_id: str


class StudentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    email: str
    phone: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    parent_email: str | None = None
    batch_id: str | None = None


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    profile_id: str | None = None
    name: str
    email: str
    phone: str | None = None
    parent_name: str | None = None
    parent_phone: str | None = None
    parent_email: str | None = None
    enrollment_no: str | None = None
    attendance_rate: float | None = None


class ParentCallCreate(BaseModel):
    outcome: Literal["connected", "no_answer", "voicemail", "follow_up_scheduled"] = "connected"
    notes: str | None = None


class ParentCallOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    student_id: str
    called_by: str | None = None
    parent_name: str | None = None
    parent_phone: str
    outcome: str
    notes: str | None = None
    called_at: datetime


class LectureCreate(BaseModel):
    batch_id: str
    title: str = Field(min_length=2, max_length=255)
    subject: str | None = None
    room: str | None = None
    scheduled_date: date
    start_time: str
    end_time: str
    teacher_profile_id: str | None = None
    status: Literal["scheduled", "in_progress", "finished", "cancelled"] = "scheduled"


class LectureStatusUpdate(BaseModel):
    status: Literal["scheduled", "in_progress", "finished", "cancelled"]


class LectureOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    batch_id: str
    batch_name: str | None = None
    teacher_profile_id: str | None = None
    title: str
    subject: str | None = None
    room: str | None = None
    scheduled_date: date
    start_time: str
    end_time: str
    status: str
    attendance_marked: bool = False
    created_at: datetime


class AttendanceItemInput(BaseModel):
    student_id: str
    status: Literal["present", "absent", "late"]
    remarks: str | None = None


class MarkAttendanceRequest(BaseModel):
    records: list[AttendanceItemInput]
    edit_reason: str | None = None


class AttendanceRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    lecture_id: str
    batch_id: str
    student_id: str
    student_name: str | None = None
    status: Literal["present", "absent", "late"]
    remarks: str | None = None
    marked_by: str | None = None
    edited_by: str | None = None
    edit_count: int
    updated_at: datetime


class LowAttendanceStudentOut(BaseModel):
    student_id: str
    student_name: str
    batch_id: str
    batch_name: str
    attendance_rate: float
    total_sessions: int
    attended_sessions: int
    missed_sessions: int
    parent_name: str | None = None
    parent_phone: str | None = None


class NoticeCreate(BaseModel):
    batch_id: str | None = None
    title: str = Field(min_length=2, max_length=255)
    content: str = Field(min_length=2)
    is_urgent: bool = False
    is_pinned: bool = False


class NoticeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    batch_id: str | None = None
    batch_name: str = "All Batches"
    title: str
    content: str
    is_urgent: bool
    is_pinned: bool
    author_name: str
    created_at: datetime


class ResourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    batch_id: str
    batch_name: str | None = None
    title: str
    description: str | None = None
    file_name: str
    file_url: str
    file_type: str | None = None
    file_size_bytes: int | None = None
    uploader_name: str | None = None
    created_at: datetime


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    event_type: str
    title: str
    message: str
    link_path: str | None = None
    is_read: bool
    created_at: datetime


class ActivityLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    actor_name: str
    actor_role: str
    action_type: str
    entity_type: str
    entity_id: str | None = None
    description: str
    metadata_json: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class AnalyticsSummaryOut(BaseModel):
    total_students: int
    active_batches: int
    archived_batches: int
    total_lectures: int
    completed_sessions_today: int
    total_sessions_today: int
    avg_attendance_today: float
    overall_attendance_rate: float
    low_attendance_count: int
    batch_breakdown: list[dict[str, Any]]


class AttendanceAuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    lecture_id: str
    student_id: str
    student_name: str | None = None
    editor_name: str
    previous_status: str | None = None
    new_status: str
    reason: str | None = None
    edited_at: datetime


class DashboardOverviewOut(BaseModel):
    role: str
    institute_name: str
    summary: AnalyticsSummaryOut
    todays_lectures: list[LectureOut]
    pending_attendance_lectures: list[LectureOut]
    low_attendance_watchlist: list[LowAttendanceStudentOut]
    recent_activity: list[ActivityLogOut]
    recent_notices: list[NoticeOut]
    unread_notifications: int
