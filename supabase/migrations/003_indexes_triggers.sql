-- ============================================================================
-- IntelliX V1 — 003_indexes_triggers.sql
-- Operational Indexes, Updated-At Triggers & Invite Activation RPC
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_institute_role ON public.profiles(institute_id, role);
CREATE INDEX IF NOT EXISTS idx_batches_institute_archived ON public.batches(institute_id, is_archived);
CREATE INDEX IF NOT EXISTS idx_batch_students_batch ON public.batch_students(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_students_student ON public.batch_students(student_id);
CREATE INDEX IF NOT EXISTS idx_lectures_batch_date ON public.lecture_sessions(batch_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_lectures_teacher ON public.lecture_sessions(teacher_profile_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_lecture ON public.attendance_records(lecture_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student ON public.attendance_records(student_id, batch_id);
CREATE INDEX IF NOT EXISTS idx_parent_calls_student ON public.parent_call_logs(student_id, called_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_institute_batch ON public.notices(institute_id, batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resources_batch ON public.resources(batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_institute_time ON public.activity_logs(institute_id, created_at DESC);

-- Generic updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_institutes_touch ON public.institutes;
CREATE TRIGGER trg_institutes_touch BEFORE UPDATE ON public.institutes
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_touch ON public.profiles;
CREATE TRIGGER trg_profiles_touch BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_batches_touch ON public.batches;
CREATE TRIGGER trg_batches_touch BEFORE UPDATE ON public.batches
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_lectures_touch ON public.lecture_sessions;
CREATE TRIGGER trg_lectures_touch BEFORE UPDATE ON public.lecture_sessions
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_attendance_records_touch ON public.attendance_records;
CREATE TRIGGER trg_attendance_records_touch BEFORE UPDATE ON public.attendance_records
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Invite code lookup RPC for activation flow
CREATE OR REPLACE FUNCTION public.verify_invite_code(p_code TEXT, p_email TEXT)
RETURNS TABLE (
    institute_id UUID,
    role TEXT,
    full_name TEXT,
    batch_id UUID
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT ic.institute_id, ic.role, ic.full_name, ic.batch_id
  FROM public.invite_codes ic
  WHERE UPPER(ic.code) = UPPER(p_code)
    AND LOWER(ic.email) = LOWER(p_email)
    AND ic.used_at IS NULL
    AND (ic.expires_at IS NULL OR ic.expires_at > NOW())
  LIMIT 1;
$$;
