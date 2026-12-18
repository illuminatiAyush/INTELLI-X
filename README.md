# IntelliX (V1) — Academic Operations Platform

IntelliX is an operations-first **Academic Operations Platform** designed for a single coaching institute (default seed: **Eskolaria Academy**). Rather than acting as a generic LMS or billing portal, IntelliX models the complete institute operational loop as a single traceable source of truth:

```text
Institute -> Batches -> Teachers / Students / Lectures -> AttendanceSession -> AttendanceRecord -> Analytics + Notifications + ActivityLog
```

Auth, session management, row-level authorization, file storage, realtime streams, and relational state are stored **strictly in Supabase**.

---

## Scope & Operational Boundaries (V1)

### Included in V1
- **Single Coaching Institute Workspace** (`institutes` + role-scoped `profiles`).
- **3 Strict Roles**: `admin`, `teacher`, and `student` across UI routing, Supabase RLS policies, and FastAPI dependencies.
- **Invite-Only Onboarding**: Admin-generated single-use invite tokens (`invite_codes`), `verify_invite_code` Supabase RPC, Supabase Auth registration, and `POST /api/v1/auth/activate-profile`.
- **Batch Management & Archival**: Create/update/archive batches (`is_archived`), enroll/unenroll students (`batch_students`), assign faculty, and block new lectures/enrollments on archived batches.
- **Lecture Scheduling**: Create lectures, filter by batch or date, track status (`scheduled`, `in_progress`, `finished`, `cancelled`), and prevent overlapping/invalid mutations.
- **Traceable Lecture Attendance**: Mark/update attendance (`present`, `absent`, `late`) per `lecture_sessions` row, record `marked_by`, `edited_by`, and `edit_count`, and persist per-edit audit trails (`attendance_audit_logs`).
- **Low-Attendance Watchlist (< 75%) & Interventions**: Flag students below threshold, execute `Call Parent` modal logging (`parent_call_logs` with outcomes `connected`, `no_answer`, `voicemail`, `follow_up_scheduled`), and download per-student ReportLab/jsPDF dossiers.
- **Notices & Learning Resources**: Publish institute-wide or batch-targeted announcements (`notices`), upload/download/delete batch study resources (`resources` / `materials` + Supabase Storage).
- **Event-Driven Notifications & Admin Activity Log**: Per-user inbox (`notifications`) and immutable operational audit trail (`activity_logs`).

### Explicitly Out of Scope (V1)
- Multi-branch / multi-tenant super-admin hierarchies.
- Tuition fees, invoicing, or payment gateways.
- Separate Parent login portal (parent contact details live on `students` for `Call Parent` intervention logging).

---

## Role Matrix & UI Navigation

| Role | Access Scope | Navigation / Capabilities |
|---|---|---|
| **Admin (`admin`)** | Full institute operations across all active & archived batches | **8-Tab Sidebar**: Dashboard, Batches, Schedule, Attendance, Notices, Resources, Analytics, Activity Log (+ **Settings** & top-right **Notifications** bell). Can generate invite codes, archive batches, view all call logs, download student PDF reports, and read `activity_logs`. |
| **Teacher (`teacher`)** | Scoped strictly to assigned batches and lectures | View assigned batches/students, schedule/update lecture statuses, mark & edit attendance (with edit reasons), monitor sub-75% watchlist, log parent calls, publish batch notices, and upload batch resources. Blocked (`403`) from admin invite/log endpoints. |
| **Student (`student`)** | Read-only personal workspace | View enrolled batches, personal attendance history (`/api/v1/attendance/my`), institute-wide and enrolled batch notices, enrolled batch resources, and personal attendance analytics. |

### Admin Dashboard Overview Layout
- **Today's Lectures**: Horizontal cards showing batch name, subject, schedule window, and status (`Finished`, `In Progress`, `Scheduled`).
- **Attendance Overview**: Aggregate attendance percentage, completed vs total sessions, pending attendance mark queue with quick action buttons, and **Low Attendance Watchlist (Sub-75%)** with `Call Parent` and `Download Report` actions.
- **Recent Activity Log**: Timeline preview of recent attendance marks/edits, lecture schedules, resource uploads, and parent calls.
- **Recent Notices**: Latest 3 institute or batch announcements.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React `19.2`, Vite `7.3`, Tailwind CSS `3.4`, React Router DOM `7.13`, Framer Motion `12`, Recharts `3.8`, Chart.js `4.5`, jsPDF `4.2` + `jspdf-autotable`, Lucide React `0.577` |
| **Database, Auth, Storage & Realtime** | Supabase (PostgreSQL 15+, Row Level Security, Supabase Auth JWTs, Storage bucket `materials`, Postgres Changes Realtime) |
| **Backend API (`backend/`)** | Python `3.11+`, FastAPI `>=0.110`, SQLAlchemy `>=2.0.30`, Pydantic `>=2.7`, Pydantic Settings, PyJWT `>=2.8`, ReportLab `>=4.1` |
| **Quality & Testing** | Ruff, Mypy (strict function typing on `app/`), Pytest (`15` tests), ESLint `9` |

---

## Supabase Database Schema (`supabase/migrations/`)

Run the SQL migrations sequentially in the Supabase SQL Editor:

1. **`001_schema.sql`** — Core relational schema (16 tables):
   - `institutes`, `profiles`, `invite_codes`, `teachers`, `students`
   - `batches`, `batch_students`, `lecture_sessions`
   - `attendance_sessions`, `attendance_records`, `attendance_audit_logs`
   - `parent_call_logs`, `notices`, `resources`, `notifications`, `activity_logs`
2. **`002_rls_policies.sql`** — Role-based RLS across all tables + `current_user_role()` and `current_user_institute_id()` helpers.
3. **`003_indexes_triggers.sql`** — Base foreign-key/query indexes, `touch_updated_at()` `BEFORE UPDATE` triggers, and `verify_invite_code(p_code, p_email)` RPC.
4. **`004_scaling_rls_and_rpcs.sql`** — Security & performance hardening:
   - Pinned `SET search_path = public, pg_temp` on helper functions.
   - Scalar `initPlan` `(SELECT ...)` RLS policy rewrites & JWT `app_metadata` fast-path.
   - Partial & covering composite indexes (`idx_batches_active_institute`, `idx_invites_pending_code_email`, `idx_lectures_institute_date_status`, `idx_attendance_records_inst_batch_student_status`, `idx_attendance_sessions_inst_lecture`, `idx_notifications_unread_created`).
   - `public.v_student_attendance_summary` (`WITH (security_invoker = true)`).
   - `public.get_admin_dashboard_snapshot(p_threshold)` JSONB aggregation RPC.
5. **`supabase/seed.sql`** *(optional)* — Seeds *Eskolaria Academy*, faculty, students, active/archived batches, lectures, attendance, notices, notifications, and sample invite code `7X92KL`.

---

## FastAPI REST API Reference (`/api/v1`)

All endpoints under `/api/v1` require a valid Supabase Bearer JWT (`Authorization: Bearer <access_token>`) except health probes.

### Health Probes
- `GET /health` & `GET /health/live` — Liveness probe (`status`, `institute`).
- `GET /health/ready` — Readiness probe executing `SELECT 1` against configured Postgres (`503` if unconfigured/unreachable).

### Auth, Invites & Profile (`/api/v1/auth`)
- `GET /api/v1/auth/me` — Resolve authenticated user profile, role, `institute_id`, `teacher_id`, and `student_id`.
- `PATCH /api/v1/auth/me` — Update current user's `full_name` and `phone`.
- `POST /api/v1/auth/invites` *(Admin)* — Create single-use 6-character invite code with optional `batch_id` and parent contact info.
- `GET /api/v1/auth/invites` *(Admin)* — List institute invite codes.
- `POST /api/v1/auth/activate-profile` — Link authenticated Supabase user (matching invite email) to `profiles`, `students`/`teachers`, and `batch_students`.

### Institute, Teachers, Students & Batches
- `GET /api/v1/institute` | `PATCH /api/v1/institute` *(Admin)* — View/update institute metadata.
- `GET /api/v1/teachers` | `POST /api/v1/teachers` *(Admin)* | `DELETE /api/v1/teachers/{teacher_id}` *(Admin)*
- `GET /api/v1/students` *(Admin/Teacher)* | `POST /api/v1/students` *(Admin)* | `GET /api/v1/students/{student_id}/call-logs` *(Admin/Teacher)*
- `GET /api/v1/batches` | `POST /api/v1/batches` *(Admin)* | `GET /api/v1/batches/{batch_id}` | `PATCH /api/v1/batches/{batch_id}` *(Admin — edit or archive/restore)*
- `GET /api/v1/batches/{batch_id}/students` | `POST /api/v1/batches/{batch_id}/students` *(Admin)* | `DELETE /api/v1/batches/{batch_id}/students/{student_id}` *(Admin)*

### Lectures, Attendance, Watchlist & PDF Reports
- `GET /api/v1/lectures` | `POST /api/v1/lectures` *(Admin/Teacher)* | `PATCH /api/v1/lectures/{lecture_id}/status` *(Admin/Teacher)*
- `GET /api/v1/attendance/lectures/{lecture_id}` — Role-scoped records (students only receive their own row).
- `POST /api/v1/attendance/lectures/{lecture_id}/mark` *(Admin/Teacher)* — Upserts session & records, increments `edit_count`, records `attendance_audit_logs`, triggers admin notifications on edits, and alerts admins/logs activity.
- `GET /api/v1/attendance/lectures/{lecture_id}/history` *(Admin/Teacher)* — Traceable edit log for a lecture.
- `GET /api/v1/attendance/my` — Student personal attendance records.
- `GET /api/v1/attendance/watchlist?threshold=75` *(Admin/Teacher)* — SQL-aggregated sub-threshold students.
- `POST /api/v1/students/{student_id}/call-logs` *(via `students` / operations)* — Logs parent call intervention & updates `activity_logs` / notifications.
- `GET /api/v1/reports/students/{student_id}/pdf` — Streams generated ReportLab PDF attendance dossier (`application/pdf`).

### Notices, Resources, Analytics, Dashboard & Audit
- `GET /api/v1/notices` | `POST /api/v1/notices` *(Admin/Teacher — notifies enrolled students)*
- `GET /api/v1/resources` | `POST /api/v1/resources` *(Admin/Teacher multipart upload)* | `GET /api/v1/resources/file/{stored_name}` | `DELETE /api/v1/resources/{resource_id}`
- `GET /api/v1/analytics/summary` — Role-scoped attendance rate, batch breakdown, and low-attendance count.
- `GET /api/v1/dashboard/overview` — Combined dashboard snapshot endpoint.
- `GET /api/v1/notifications` | `POST /api/v1/notifications/{notification_id}/read` | `POST /api/v1/notifications/read-all`
- `GET /api/v1/activity-logs` *(Admin)* — Immutable institute audit log (`limit` 1..200).

---

## Local Development Setup

### 1. Frontend Configuration (`.env`)

Create `.env` at the repository root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_URL=http://localhost:8000/api/v1
```

Install & start Vite (`http://localhost:5173`):

```bash
npm install
npm run dev
```

### 2. Backend Configuration (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
DATABASE_URL=postgresql+psycopg://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_JWT_SECRET=your-supabase-jwt-secret
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

ENVIRONMENT=production
INSTITUTE_NAME=Eskolaria Academy
DEFAULT_INSTITUTE_ID=11111111-1111-1111-1111-111111111111
```

Run FastAPI locally (`http://127.0.0.1:8000`):

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

> **Note:** FastAPI intentionally has no default local SQLite fallback at runtime (`database_url = ""`). If `DATABASE_URL` or `SUPABASE_JWT_SECRET` is omitted in non-test environments, `get_db()` / `decode_bearer_token()` fails loudly with HTTP `503`.

---

## Verification & Testing

### Backend (`backend/`)
The test suite (`backend/tests/`) sets `ENVIRONMENT=test` and overrides `get_db` with an isolated temporary SQLite database per test so RBAC, batch archival, traceability, SQL watchlist queries, Supavisor URL detection, and PDF report generation execute deterministically offline:

```bash
cd backend
ruff check .
mypy app
pytest -v
```

Current test suites:
- `test_rbac_and_auth.py` (6 tests): `/health`, `/health/live`, `/health/ready`, Supavisor transaction-pooler detection, forged `user_metadata` role rejection, unauthenticated `401`, admin/teacher/student `403` isolation, invite-only `/auth/activate-profile`.
- `test_batches_lectures_attendance.py` (3 tests): Batch archival guards, teacher scoping & attendance edit traceability, SQL low-attendance watchlist.
- `test_extended_v1_features.py` (4 tests): Supabase JWT profile update, invite generation & linking, teacher & institute management, batch detail unenroll + audit + dashboard overview.
- `test_operations_and_reports.py` (2 tests): Parent call logging & notifications, notices/resources/analytics & PDF dossier stream.

### Frontend
```bash
npm run build
npx eslint vite.config.js src/App.jsx src/hooks/useAppQuery.js src/pages/dashboard/AdminDashboard.jsx
```

---

## License

Private (under active development).
