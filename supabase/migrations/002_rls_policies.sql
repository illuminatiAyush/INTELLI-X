-- ============================================================================
-- IntelliX V1 — 002_rls_policies.sql
-- Role-Based Row Level Security (admin, teacher, student)
-- ============================================================================

-- Helper functions to resolve current user role and institute cleanly
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_institute_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT institute_id FROM public.profiles WHERE id = auth.uid();
$$;

-- Enable RLS across all operational tables
ALTER TABLE public.institutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecture_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ── Institutes ──
CREATE POLICY "Users can read their institute"
  ON public.institutes FOR SELECT
  USING (id = public.current_user_institute_id());

CREATE POLICY "Admins can update their institute"
  ON public.institutes FOR UPDATE
  USING (id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Profiles ──
CREATE POLICY "Users can view profiles in their institute"
  ON public.profiles FOR SELECT
  USING (institute_id = public.current_user_institute_id());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Admins manage institute profiles"
  ON public.profiles FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Invite Codes ──
CREATE POLICY "Admins manage invite codes"
  ON public.invite_codes FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Teachers & Students ──
CREATE POLICY "Institute members view teachers"
  ON public.teachers FOR SELECT
  USING (institute_id = public.current_user_institute_id());

CREATE POLICY "Admins manage teachers"
  ON public.teachers FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

CREATE POLICY "Admins and teachers view institute students"
  ON public.students FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() IN ('admin', 'teacher')
      OR profile_id = auth.uid()
    )
  );

CREATE POLICY "Admins manage students"
  ON public.students FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Batches ──
CREATE POLICY "Admin views all batches, Teacher views assigned, Student views enrolled"
  ON public.batches FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'teacher' AND teacher_profile_id = auth.uid())
      OR (public.current_user_role() = 'student' AND EXISTS (
        SELECT 1 FROM public.batch_students bs
        WHERE bs.batch_id = batches.id AND bs.student_profile_id = auth.uid()
      ))
    )
  );

CREATE POLICY "Admins manage batches"
  ON public.batches FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Batch Students ──
CREATE POLICY "View batch enrollments"
  ON public.batch_students FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() IN ('admin', 'teacher')
      OR student_profile_id = auth.uid()
    )
  );

CREATE POLICY "Admins manage enrollments"
  ON public.batch_students FOR ALL
  USING (institute_id = public.current_user_institute_id() AND public.current_user_role() = 'admin');

-- ── Lecture Sessions ──
CREATE POLICY "Role-scoped lecture reads"
  ON public.lecture_sessions FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'teacher' AND teacher_profile_id = auth.uid())
      OR (public.current_user_role() = 'student' AND EXISTS (
        SELECT 1 FROM public.batch_students bs
        WHERE bs.batch_id = lecture_sessions.batch_id AND bs.student_profile_id = auth.uid()
      ))
    )
  );

CREATE POLICY "Admins and assigned teachers manage lectures"
  ON public.lecture_sessions FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'teacher' AND teacher_profile_id = auth.uid())
    )
  );

-- ── Attendance Sessions & Records ──
CREATE POLICY "Role-scoped attendance session reads"
  ON public.attendance_sessions FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR EXISTS (
        SELECT 1 FROM public.lecture_sessions ls
        WHERE ls.id = attendance_sessions.lecture_id
          AND ls.teacher_profile_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins and assigned teachers mark attendance sessions"
  ON public.attendance_sessions FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR EXISTS (
        SELECT 1 FROM public.lecture_sessions ls
        WHERE ls.id = attendance_sessions.lecture_id
          AND ls.teacher_profile_id = auth.uid()
      )
    )
  );

CREATE POLICY "Students see only own attendance records; Teachers see assigned batch; Admins see all"
  ON public.attendance_records FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR (public.current_user_role() = 'teacher' AND EXISTS (
        SELECT 1 FROM public.lecture_sessions ls
        WHERE ls.id = attendance_records.lecture_id
          AND ls.teacher_profile_id = auth.uid()
      ))
      OR (public.current_user_role() = 'student' AND EXISTS (
        SELECT 1 FROM public.students s
        WHERE s.id = attendance_records.student_id
          AND s.profile_id = auth.uid()
      ))
    )
  );

CREATE POLICY "Admins and assigned teachers upsert attendance records"
  ON public.attendance_records FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() = 'admin'
      OR EXISTS (
        SELECT 1 FROM public.lecture_sessions ls
        WHERE ls.id = attendance_records.lecture_id
          AND ls.teacher_profile_id = auth.uid()
      )
    )
  );

-- ── Parent Call Logs ──
CREATE POLICY "Admins and teachers manage parent call logs"
  ON public.parent_call_logs FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND public.current_user_role() IN ('admin', 'teacher')
  );

-- ── Notices ──
CREATE POLICY "Institute members read relevant notices"
  ON public.notices FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      batch_id IS NULL
      OR public.current_user_role() = 'admin'
      OR public.current_user_role() = 'teacher'
      OR EXISTS (
        SELECT 1 FROM public.batch_students bs
        WHERE bs.batch_id = notices.batch_id AND bs.student_profile_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins and teachers publish notices"
  ON public.notices FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND public.current_user_role() IN ('admin', 'teacher')
  );

-- ── Resources ──
CREATE POLICY "Students read enrolled batch resources; Admins/Teachers read all"
  ON public.resources FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND (
      public.current_user_role() IN ('admin', 'teacher')
      OR EXISTS (
        SELECT 1 FROM public.batch_students bs
        WHERE bs.batch_id = resources.batch_id AND bs.student_profile_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins and teachers manage resources"
  ON public.resources FOR ALL
  USING (
    institute_id = public.current_user_institute_id()
    AND public.current_user_role() IN ('admin', 'teacher')
  );

-- ── Notifications ──
CREATE POLICY "Users read and update own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid());

-- ── Activity Logs (Admin Audit Trail Only) ──
CREATE POLICY "Only admins view audit activity logs"
  ON public.activity_logs FOR SELECT
  USING (
    institute_id = public.current_user_institute_id()
    AND public.current_user_role() = 'admin'
  );
