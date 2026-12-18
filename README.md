# IntelliX (V1) — Academic Operations Platform

IntelliX is an operations-first **Academic Operations Platform** built for a single coaching institute (default seed: *Eskolaria Academy*). It centralizes batch operations, lecture scheduling, traceable lecture attendance, parent call intervention logging, student PDF reports, notices, learning resources, notifications, analytics, and an immutable admin activity log.

---

## Core Capabilities & Roles

IntelliX enforces strict 3-role isolation across the UI, Supabase Row Level Security (RLS), and the FastAPI backend:

- **Admin (`admin`)**: Full institute command center across 8 primary sections (**Dashboard**, **Batches**, **Schedule**, **Attendance**, **Notices**, **Resources**, **Analytics**, **Activity Log**) plus **Settings** and **Notifications**. Manages batch archival, invite code generation, parent call logging, watchlist interventions, and audit trails.
- **Teacher (`teacher`)**: Scoped to assigned batches and lectures. Schedules lectures, marks/edits lecture attendance with reason-tracked audit logs, publishes batch notices, uploads learning resources, and monitors low-attendance watchlists.
- **Student (`student`)**: Read-only personal workspace scoped to enrolled batches, personal attendance history, notices, downloadable resources, and analytics.

### Key Operational Modules

- **Invite-Only Onboarding**: Accounts are provisioned via single-use admin invite codes (`invite_codes`), verified through the `verify_invite_code` Supabase RPC, registered in **Supabase Auth**, and linked via `POST /api/v1/auth/activate-profile`.
- **Lecture-Based Attendance & Traceability**: Tracks `present`, `absent`, and `late` records per lecture session along with `marked_by`, `edited_by`, `edit_count`, and immutable audit entries (`attendance_audit_entries`).
- **Low-Attendance Watchlist (< 75%)**: Identifies at-risk students per active batch with direct `Call Parent` intervention logging (`parent_call_logs`) and individual **Student PDF Report** downloads (`reportlab` backend endpoint + frontend PDF generator).
- **Notices & Resources**: Batch-targeted or institute-wide announcements (`notices`) and Supabase Storage-backed learning resources (`materials` / `resources`).
- **Notifications & Activity Log**: Event-driven user notifications (`notifications`) and institute-wide chronological operational audit trails (`activity_logs`).

---

## Tech Stack

- **Frontend**: React 19, Vite 7, Tailwind CSS, React Router v7, Framer Motion, Recharts, Chart.js, jsPDF, Lucide React
- **Auth, Database, Storage & Realtime**: **Supabase** (PostgreSQL + RLS + Supabase Auth + Supabase Storage + Realtime)
- **Backend API (`backend/`)**: Python 3.11+, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, ReportLab
- **Quality & Testing**: Ruff, Mypy, Pytest, ESLint

---

## Architecture & Scaling Highlights

Auth and database state remain **strictly in Supabase** (`supabase/migrations/001_schema.sql` through `004_scaling_rls_and_rpcs.sql`). Detailed design decisions are documented in [ARCHITECTURE.md](ARCHITECTURE.md).

- **Database & RLS Scaling**: `004_scaling_rls_and_rpcs.sql` pins `search_path` on `SECURITY DEFINER` helpers, uses scalar `initPlan` `(SELECT ...)` wrappers and JWT `app_metadata` fast-paths in RLS policies, adds partial/covering composite indexes, provides the `security_invoker` view `v_student_attendance_summary`, and exposes `get_admin_dashboard_snapshot()` for single-roundtrip SQL aggregation.
- **FastAPI Pooler & Query Optimization**: Automatically adapts `session.py` for Supabase Supavisor transaction pooling (`:6543/` or `pgbouncer=true` -> `NullPool` + `prepare_threshold=None`) vs session mode (`pool_pre_ping=True`, bounded pool, `statement_timeout`), eliminates N+1 queries via SQL `GROUP BY` / `CASE` pushdown, and ships with `GZipMiddleware`, per-IP sliding-window rate limiting, `/health/live`, and `/health/ready`.
- **Frontend Performance**: Route-level `React.lazy()` + `Suspense` splitting in `src/App.jsx`, vendor `manualChunks` in `vite.config.js`, and bounded LRU caching (`MAX_CACHE_ENTRIES = 120`) + in-flight request coalescing + stale-while-revalidate in `src/hooks/useAppQuery.js`.

---

## Repository Layout

```text
├── src/
│   ├── components/          # UI primitives, layout, notifications menu, lecture cards
│   ├── context/             # AuthContext (Supabase Auth + profiles) and ThemeContext
│   ├── hooks/               # useAppQuery.js (LRU cache + request deduplication)
│   ├── lib/                 # supabase.js client & api.js (Bearer token forwarding)
│   ├── pages/               # LandingPage, AuthPage, dashboard/* role views
│   ├── services/            # Supabase operational service modules
│   └── utils/               # studentPdfReport.js and helpers
├── backend/
│   ├── app/
│   │   ├── api/v1/          # auth, batches, lectures, attendance, notices, resources, analytics, activity_logs, notifications, reports, dashboard, teachers, students, institute
│   │   ├── core/            # config.py, security.py (Supabase JWT verify), deps.py (RBAC guards)
│   │   ├── db/              # models.py, session.py (Supavisor-aware), base.py, seed.py
│   │   ├── schemas/         # Pydantic v2 schemas
│   │   ├── services/        # Event dispatcher & notifications
│   │   └── utils/           # pdf_generator.py (ReportLab reports)
│   ├── tests/               # pytest unit, integration, and RBAC test suites
│   ├── .env.example         # Backend Supabase Postgres + JWT environment template
│   └── requirements.txt
└── supabase/
    ├── migrations/          # 001_schema.sql .. 004_scaling_rls_and_rpcs.sql
    └── seed.sql             # Eskolaria Academy seed dataset
```

---

## Getting Started

### 1. Supabase Database Setup

Apply the SQL files in order inside your Supabase SQL Editor (or via Supabase CLI):

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_indexes_triggers.sql`
4. `supabase/migrations/004_scaling_rls_and_rpcs.sql`
5. `supabase/seed.sql` *(optional Eskolaria Academy sample dataset)*

### 2. Frontend Setup

Configure `.env` in the repository root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_URL=http://localhost:8000/api/v1
```

Install dependencies and run Vite:

```bash
npm install
npm run dev
```

Build and lint:

```bash
npm run build
npm run lint
```

### 3. Backend API Setup (FastAPI + Supabase Postgres)

Copy `backend/.env.example` to `backend/.env` and configure your Supabase credentials (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`). When `DATABASE_URL` is unset, `get_db()` returns HTTP `503` instead of falling back to a local database.

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 4. Backend Verification Suite

Automated tests override `get_db` with an isolated temporary SQLite test database and `ENVIRONMENT=test` so the suite runs deterministically offline:

```bash
cd backend
ruff check .
mypy app
pytest -v
```

---

## License

Private (under active development).
