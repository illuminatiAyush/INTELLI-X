-- ============================================================================
-- IntelliX V1 — seed.sql
-- Default Single Coaching Institute: Eskolaria Academy
-- ============================================================================

INSERT INTO public.institutes (id, name, owner_name, email, phone, join_code)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Eskolaria Academy',
  'Dr. Arvind Kulkarni',
  'director@eskolaria.edu',
  '+91 98200 11223',
  'ESK001'
)
ON CONFLICT (id) DO NOTHING;

-- Profiles (Admin, 2 Teachers, 5 Students)
INSERT INTO public.profiles (id, email, full_name, first_name, last_name, phone, role, institute_id, is_activated)
VALUES
  ('22222222-2222-2222-2222-222222222201', 'admin@eskolaria.edu', 'Arvind Kulkarni', 'Arvind', 'Kulkarni', '+91 98200 11223', 'admin', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222202', 'verma@eskolaria.edu', 'Prof. Rajesh Verma', 'Rajesh', 'Verma', '+91 98201 22334', 'teacher', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222203', 'ray@eskolaria.edu', 'Dr. Ananya Ray', 'Ananya', 'Ray', '+91 98202 33445', 'teacher', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222211', 'aarav@eskolaria.edu', 'Aarav Mehta', 'Aarav', 'Mehta', '+91 98201 44520', 'student', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222212', 'riya@eskolaria.edu', 'Riya Sen', 'Riya', 'Sen', '+91 97112 88909', 'student', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222213', 'kabir@eskolaria.edu', 'Kabir Joshi', 'Kabir', 'Joshi', '+91 98334 11199', 'student', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222214', 'ananya@eskolaria.edu', 'Ananya Nair', 'Ananya', 'Nair', '+91 98111 77654', 'student', '11111111-1111-1111-1111-111111111111', TRUE),
  ('22222222-2222-2222-2222-222222222215', 'rohan@eskolaria.edu', 'Rohan Deshmukh', 'Rohan', 'Deshmukh', '+91 98450 22311', 'student', '11111111-1111-1111-1111-111111111111', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Teachers
INSERT INTO public.teachers (id, profile_id, institute_id, name, email, phone, specialization)
VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Prof. Rajesh Verma', 'verma@eskolaria.edu', '+91 98201 22334', 'Physics & Mechanics'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111111', 'Dr. Ananya Ray', 'ray@eskolaria.edu', '+91 98202 33445', 'Organic Chemistry')
ON CONFLICT (id) DO NOTHING;

-- Students (with parent contact metadata)
INSERT INTO public.students (id, profile_id, institute_id, name, email, phone, parent_name, parent_phone, parent_email, enrollment_no)
VALUES
  ('44444444-4444-4444-4444-444444444401', '22222222-2222-2222-2222-222222222211', '11111111-1111-1111-1111-111111111111', 'Aarav Mehta', 'aarav@eskolaria.edu', '+91 98201 44520', 'Sanjay Mehta', '+91 98201 44521', 'sanjay.mehta@mail.com', 'ESK-2026-001'),
  ('44444444-4444-4444-4444-444444444402', '22222222-2222-2222-2222-222222222212', '11111111-1111-1111-1111-111111111111', 'Riya Sen', 'riya@eskolaria.edu', '+91 97112 88909', 'Sunita Sen', '+91 97112 88910', 'sunita.sen@mail.com', 'ESK-2026-002'),
  ('44444444-4444-4444-4444-444444444403', '22222222-2222-2222-2222-222222222213', '11111111-1111-1111-1111-111111111111', 'Kabir Joshi', 'kabir@eskolaria.edu', '+91 98334 11199', 'Manoj Joshi', '+91 98334 11200', 'manoj.joshi@mail.com', 'ESK-2026-003'),
  ('44444444-4444-4444-4444-444444444404', '22222222-2222-2222-2222-222222222214', '11111111-1111-1111-1111-111111111111', 'Ananya Nair', 'ananya@eskolaria.edu', '+91 98111 77654', 'Vikram Nair', '+91 98111 77655', 'vikram.nair@mail.com', 'ESK-2026-004'),
  ('44444444-4444-4444-4444-444444444405', '22222222-2222-2222-2222-222222222215', '11111111-1111-1111-1111-111111111111', 'Rohan Deshmukh', 'rohan@eskolaria.edu', '+91 98450 22311', 'Priya Deshmukh', '+91 98450 22312', 'priya.d@mail.com', 'ESK-2026-005')
ON CONFLICT (id) DO NOTHING;

-- Batches (2 active, 1 archived)
INSERT INTO public.batches (id, institute_id, name, subject, teacher_id, teacher_profile_id, join_code, is_archived)
VALUES
  ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111111', 'Alpha JEE 2026', 'Physics', '33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', 'ALPHAJEE26', FALSE),
  ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111111', 'NEET Morning 2026', 'Chemistry', '33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222203', 'NEETMORN26', FALSE),
  ('55555555-5555-5555-5555-555555555503', '11111111-1111-1111-1111-111111111111', 'Crash Course 2025', 'Mathematics', '33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222202', 'CRASH2025', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Enrollments
INSERT INTO public.batch_students (batch_id, student_id, student_profile_id, institute_id)
VALUES
  ('55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444401', '22222222-2222-2222-2222-222222222211', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444404', '22222222-2222-2222-2222-222222222214', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444405', '22222222-2222-2222-2222-222222222215', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555502', '44444444-4444-4444-4444-444444444402', '22222222-2222-2222-2222-222222222212', '11111111-1111-1111-1111-111111111111'),
  ('55555555-5555-5555-5555-555555555502', '44444444-4444-4444-4444-444444444403', '22222222-2222-2222-2222-222222222213', '11111111-1111-1111-1111-111111111111')
ON CONFLICT (batch_id, student_id) DO NOTHING;

-- Sample Invite Codes for onboarding
INSERT INTO public.invite_codes (code, email, role, full_name, institute_id, batch_id, parent_name, parent_phone)
VALUES
  ('7X92KL', 'newstudent@eskolaria.edu', 'student', 'Devansh Rao', '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555501', 'Meera Rao', '+91 98222 10020'),
  ('TCH881', 'newfaculty@eskolaria.edu', 'teacher', 'Dr. Siddharth Bose', '11111111-1111-1111-1111-111111111111', NULL, NULL, NULL)
ON CONFLICT (code) DO NOTHING;
