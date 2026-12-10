-- ============================================================================
-- IntelliX V1 — 004_scaling_rls_and_rpcs.sql
-- Systems Design & Scaling Hardening:
--   1. SECURITY DEFINER search_path hardening + JWT fast-path / initPlan RLS
--   2. Partial & covering composite indexes for hot operational filters
--   3. security_invoker summary view + single-roundtrip analytics RPCs
-- ============================================================================

-- ── 1. Hardened Helper Functions (search_path pinned + JWT claim fast-path) ──
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    NULLIF((SELECT auth.jwt() -> 'app_metadata' ->> 'role'), ''),
    (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid()) LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_institute_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    NULLIF((SELECT auth.jwt() -> 'app_metadata' ->> 'institute_id'), '')::UUID,
    (SELECT p.institute_id FROM public.profiles p WHERE p.id = (SELECT auth.uid()) LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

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
SET search_path = public, pg_temp
AS $$
  SELECT ic.institute_id, ic.role, ic.full_name, ic.batch_id
  FROM public.invite_codes ic
  WHERE UPPER(ic.code) = UPPER(p_code)
    AND LOWER(ic.email) = LOWER(p_email)
    AND ic.used_at IS NULL
    AND (ic.expires_at IS NULL OR ic.expires_at > NOW())
  LIMIT 1;
$$;

-- ── 2. Partial & Covering Indexes for High-Volume Queries ──
CREATE INDEX IF NOT EXISTS idx_batches_active_institute
  ON public.batches(institute_id, created_at DESC)
  WHERE is_archived = FALSE;

CREATE INDEX IF NOT EXISTS idx_invites_pending_code_email
  ON public.invite_codes(UPPER(code), LOWER(email))
  WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_lectures_institute_date_status
  ON public.lecture_sessions(institute_id, scheduled_date DESC, status);

CREATE INDEX IF NOT EXISTS idx_attendance_records_inst_batch_student_status
  ON public.attendance_records(institute_id, batch_id, student_id)
  INCLUDE (status, updated_at);

CREATE INDEX IF NOT EXISTS idx_attendance_sessions_inst_lecture
  ON public.attendance_sessions(institute_id, lecture_id);

CREATE INDEX IF NOT EXISTS idx_notifications_unread_created
  ON public.notifications(user_id, created_at DESC)
  WHERE is_read = FALSE;

-- ── 3. Scalar-InitPlan RLS Rewrite on Hot Tables ──
-- Wrapping helper calls in (SELECT ...) prevents per-row function re-evaluation.
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can view profiles in their institute" ON public.profiles;
CREATE POLICY "Users can view profiles in their institute"
  ON public.profiles FOR SELECT
  USING (institute_id = (SELECT public.current_user_institute_id()));

DROP POLICY IF EXISTS "Admins manage institute profiles" ON public.profiles;
CREATE POLICY "Admins manage institute profiles"
  ON public.profiles FOR ALL
  USING (
    institute_id = (SELECT public.current_user_institute_id())
    AND (SELECT public.current_user_role()) = 'admin'
  );

-- ── 4. Security-Invoker Student Attendance Summary View ──
-- Runs with caller's RLS permissions (Postgres 15+ security_invoker = true).
CREATE OR REPLACE VIEW public.v_student_attendance_summary
WITH (security_invoker = true) AS
SELECT
  bs.institute_id,
  bs.batch_id,
  b.name AS batch_name,
  b.subject AS batch_subject,
  s.id AS student_id,
  s.profile_id AS student_profile_id,
  s.name AS student_name,
  s.parent_name,
  s.parent_phone,
  COUNT(ar.id)::INTEGER AS total_sessions,
  COUNT(ar.id) FILTER (WHERE ar.status IN ('present', 'late'))::INTEGER AS attended_sessions,
  COUNT(ar.id) FILTER (WHERE ar.status = 'absent')::INTEGER AS missed_sessions,
  CASE
    WHEN COUNT(ar.id) = 0 THEN 100.0
    ELSE ROUND(
      (COUNT(ar.id) FILTER (WHERE ar.status IN ('present', 'late'))::NUMERIC / COUNT(ar.id)::NUMERIC) * 100.0,
      1
    )
  END AS attendance_rate
FROM public.batch_students bs
JOIN public.batches b ON b.id = bs.batch_id
JOIN public.students s ON s.id = bs.student_id
LEFT JOIN public.attendance_records ar
  ON ar.batch_id = bs.batch_id AND ar.student_id = bs.student_id
WHERE b.is_archived = FALSE
GROUP BY
  bs.institute_id,
  bs.batch_id,
  b.name,
  b.subject,
  s.id,
  s.profile_id,
  s.name,
  s.parent_name,
  s.parent_phone;

-- ── 5. Single-Roundtrip Aggregated Snapshot RPC (Eliminates Full-Table Scans) ──
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_snapshot(p_threshold NUMERIC DEFAULT 75.0)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inst UUID := public.current_user_institute_id();
  v_today DATE := CURRENT_DATE;
  v_total_students INTEGER := 0;
  v_active_batches INTEGER := 0;
  v_today_lectures JSONB := '[]'::JSONB;
  v_completed_today INTEGER := 0;
  v_today_rate NUMERIC := NULL;
  v_watchlist JSONB := '[]'::JSONB;
  v_recent_activity JSONB := '[]'::JSONB;
BEGIN
  IF v_inst IS NULL THEN
    RETURN jsonb_build_object('ready', FALSE);
  END IF;

  SELECT COUNT(*)::INTEGER INTO v_total_students
  FROM public.students WHERE institute_id = v_inst;

  SELECT COUNT(*)::INTEGER INTO v_active_batches
  FROM public.batches WHERE institute_id = v_inst AND is_archived = FALSE;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::JSONB) INTO v_today_lectures
  FROM (
    SELECT
      ls.id,
      ls.title,
      ls.batch_id,
      b.name AS batch_name,
      b.subject AS batch_subject,
      ls.scheduled_date,
      ls.start_time,
      ls.end_time,
      ls.room,
      ls.status
    FROM public.lecture_sessions ls
    JOIN public.batches b ON b.id = ls.batch_id
    WHERE ls.institute_id = v_inst
    ORDER BY (ls.scheduled_date = v_today) DESC, ls.scheduled_date DESC, ls.start_time ASC
    LIMIT 8
  ) t;

  SELECT COUNT(*)::INTEGER INTO v_completed_today
  FROM public.lecture_sessions
  WHERE institute_id = v_inst AND scheduled_date = v_today AND status = 'finished';

  SELECT
    ROUND(
      (COUNT(*) FILTER (WHERE ar.status IN ('present', 'late'))::NUMERIC / NULLIF(COUNT(*), 0)) * 100.0,
      0
    )
  INTO v_today_rate
  FROM public.attendance_records ar
  WHERE ar.institute_id = v_inst
    AND ar.created_at >= NOW() - INTERVAL '30 days';

  SELECT COALESCE(jsonb_agg(row_to_json(w)), '[]'::JSONB) INTO v_watchlist
  FROM (
    SELECT
      student_id AS id,
      student_name AS name,
      batch_name AS batch,
      ROUND(attendance_rate, 0)::INTEGER AS attendance,
      COALESCE(parent_name, 'Guardian') AS "parentName",
      COALESCE(parent_phone, 'N/A') AS "parentPhone",
      missed_sessions AS "missedCount"
    FROM public.v_student_attendance_summary
    WHERE institute_id = v_inst
      AND total_sessions > 0
      AND attendance_rate < p_threshold
    ORDER BY attendance_rate ASC
    LIMIT 25
  ) w;

  SELECT COALESCE(jsonb_agg(row_to_json(a)), '[]'::JSONB) INTO v_recent_activity
  FROM (
    SELECT id, action_type, description, actor_name, created_at
    FROM public.activity_logs
    WHERE institute_id = v_inst
    ORDER BY created_at DESC
    LIMIT 6
  ) a;

  RETURN jsonb_build_object(
    'ready', TRUE,
    'total_students', v_total_students,
    'active_batches', v_active_batches,
    'completed_today', v_completed_today,
    'attendance_rate', v_today_rate,
    'lectures', v_today_lectures,
    'watchlist', v_watchlist,
    'recent_activity', v_recent_activity
  );
END;
$$;
