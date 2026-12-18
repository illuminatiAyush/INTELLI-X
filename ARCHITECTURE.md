# IntelliX Systems Design & Scaling Architecture

This document details the runtime boundaries, database design, security invariants, connection pooling behavior, query pushdown strategies, and frontend performance optimizations implemented in **IntelliX V1**.

---

## 1. End-to-End Architecture Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    React 19 + Vite 7 Single-Page App                    │
│  • Route-level React.lazy() + Suspense code splitting (src/App.jsx)     │
│  • Vendor manualChunks (react, supabase, motion, charts, pdf, icons)    │
│  • Bounded LRU Map (120 entries) + In-Flight Promise Deduplication      │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │ Direct Supabase JS SDK                  │ Bearer Supabase JWT
                │ (Auth, PostgREST, RPC, Storage, WS)     │ (PDF, Complex Workflows)
                ▼                                         ▼
┌───────────────────────────────┐         ┌───────────────────────────────┐
│        Supabase Platform      │         │      FastAPI Service (/api/v1)│
│  • Auth (JWT issuance)        │         │  • Supabase JWT verification  │
│  • Postgres 15+ & RLS         │◄────────┤  • Supavisor NullPool / Pool  │
│  • get_admin_dashboard_       │         │  • SQL GROUP BY pushdown      │
│    snapshot() & verify_       │         │  • GZip + Sliding-Window      │
│    invite_code() RPCs         │         │    Rate Limiter               │
│  • Storage & Realtime         │         │  • ReportLab PDF Generator    │
└───────────────────────────────┘         └───────────────────────────────┘
```

---

## 2. Security & Auth Invariants

1. **Supabase as Single Auth Authority**
   - Password signup, credential login, token refresh, and password resets run exclusively through Supabase Auth (`supabase.auth`).
   - FastAPI (`backend/app/core/security.py`) provides **zero** `/auth/login`, `/auth/change-password`, or `password_hash` persistence; `decode_bearer_token()` verifies incoming Bearer tokens strictly using `SUPABASE_JWT_SECRET` (returning HTTP `503` if unset outside `ENVIRONMENT="test"`).
2. **No Privilege Escalation via User-Editable Claims**
   - In Supabase JWTs, `user_metadata` (`raw_user_meta_data`) can be modified by end users via `auth.updateUser()`.
   - Both Postgres RLS helpers (`004_scaling_rls_and_rpcs.sql`) and FastAPI `get_current_user()` (`backend/app/core/deps.py`) **only** inspect `app_metadata` (`role`, `institute_id`) or the authoritative `public.profiles` table when resolving permissions, ignoring `user_metadata.role` (verified by `test_user_metadata_cannot_escalate_role`).
3. **Fail-Loud Runtime Database Guard**
   - `backend/app/core/config.py` sets `database_url = ""` by default (never silently creating a local `intellix_v1.db` SQLite file at runtime).
   - `backend/app/db/session.py` sets `SessionLocal = None` when `database_url` is empty; `get_db()` raises HTTP `503 Service Unavailable` ("Supabase DATABASE_URL is not configured for FastAPI.") and `GET /health/ready` fails loudly until pointed at Supabase Postgres.
   - `backend/app/main.py` `lifespan` does not auto-run `Base.metadata.create_all` or auto-seed tables; schema and seeds live strictly in `supabase/migrations/` and `supabase/seed.sql`.

---

## 3. PostgreSQL & Supabase RLS Scaling (`supabase/migrations/004_scaling_rls_and_rpcs.sql`)

### 3.1 `SECURITY DEFINER` Hardening & Scalar `initPlan` Caching
- **Problem**: Unpinned `SECURITY DEFINER` functions risk `search_path` hijacking, and calling `auth.uid()` or `current_user_role()` directly in RLS `USING (...)` clauses can force per-row evaluation during sequential/index scans.
- **Solution**:
  - `current_user_role()`, `current_user_institute_id()`, `touch_updated_at()`, and `verify_invite_code()` pin `SET search_path = public, pg_temp`.
  - `current_user_role()` and `current_user_institute_id()` check `(SELECT auth.jwt() -> 'app_metadata' ->> ...)` first via SQL scalar subquery before falling back to `public.profiles WHERE id = (SELECT auth.uid())`.
  - Hot `profiles` RLS policies wrap `auth.uid()` and helper calls inside `(SELECT ...)` so Postgres generates a cached scalar `InitPlan` evaluated once per statement rather than once per row.

### 3.2 Partial & Covering Composite Indexes
Added to prevent index bloat and eliminate heap fetches on high-frequency filters:
- `idx_batches_active_institute` ON `batches(institute_id, created_at DESC) WHERE is_archived = FALSE` — keeps active cohort lookups minimal as historical batches archive.
- `idx_invites_pending_code_email` ON `invite_codes(UPPER(code), LOWER(email)) WHERE used_at IS NULL` — accelerates invite activation verification cleanly while ignoring consumed invites.
- `idx_lectures_institute_date_status` ON `lecture_sessions(institute_id, scheduled_date DESC, status)` — accelerates dashboard today/scheduled/finished queries.
- `idx_attendance_records_inst_batch_student_status` ON `attendance_records(institute_id, batch_id, student_id) INCLUDE (status, updated_at)` — enables index-only scans when computing batch & student attendance rates.
- `idx_attendance_sessions_inst_lecture` ON `attendance_sessions(institute_id, lecture_id)` — accelerates pending-attendance lecture diffing.
- `idx_notifications_unread_created` ON `notifications(user_id, created_at DESC) WHERE is_read = FALSE` — bounds notification bell inbox indexing strictly to unread rows.

### 3.3 `security_invoker` Summary View & Single-Roundtrip RPC
- **`public.v_student_attendance_summary` (`WITH (security_invoker = true)`)**: Respects caller RLS rules (Postgres 15+) and aggregates `total_sessions`, `attended_sessions`, `missed_sessions`, and rounded `attendance_rate` across active (`is_archived = FALSE`) batches via SQL `FILTER (WHERE ...)`.
- **`public.get_admin_dashboard_snapshot(p_threshold NUMERIC DEFAULT 75.0)`**: Runs as `SECURITY INVOKER` and returns a compact JSONB document containing:
  - `ready`, `total_students`, `active_batches`, `completed_today`
  - `attendance_rate` (30-day rolling aggregate)
  - `lectures` (top 8 ordered by today first)
  - `watchlist` (top 25 at-risk students ordered ascending by `attendance_rate`)
  - `recent_activity` (latest 6 `activity_logs`)

---

## 4. FastAPI Runtime, Connection Pooling & Query Optimization (`backend/`)

### 4.1 Supavisor vs Direct Postgres Connection Pooling (`backend/app/db/session.py`)
Supabase exposes two primary Postgres pooling modes:
1. **Supavisor Transaction Mode (`:6543/` or `pgbouncer=true`)**: Connections are multiplexed across transactions; client-side pooling or server-side prepared statements across pooled sessions cause `DuplicatePreparedStatement` or state leaks.
   - `_is_supavisor_transaction_pooler(database_url)` automatically detects `:6543/` or `pgbouncer=true`, sets `poolclass=NullPool`, disables psycopg prepared statements (`prepare_threshold=None` for `psycopg`), and sets `-c statement_timeout={db_statement_timeout_ms}`.
2. **Session / Direct Postgres Mode (`:5432/`)**:
   - Enables `pool_pre_ping=True`, `pool_size=10` (`db_pool_size`), `max_overflow=20` (`db_max_overflow`), `pool_recycle=1800` (`db_pool_recycle`), and `-c statement_timeout=10000` (`db_statement_timeout_ms`, configured in `backend/app/core/config.py`).

### 4.2 Elimination of N+1 & Python Full-Table Scans
| Endpoint / Module | Previous Pattern | Scaled Implementation |
|---|---|---|
| `GET /api/v1/attendance/watchlist` (`attendance.py`) | Iterated every `BatchStudent` in Python, firing 2 extra SQL queries per enrollment (`AttendanceRecord` list + `Student` fetch) = `O(2N + 1)` queries | Single SQL `JOIN` (`Student` -> `BatchStudent` -> `Batch` -> `AttendanceRecord`) with `GROUP BY`, `COUNT()`, and `SUM(CASE ...)` = **1 query** |
| `GET /api/v1/analytics/summary` (`analytics.py`) | Loaded all `AttendanceRecord` ORM rows into Python RAM to loop per batch and per student | SQL `GROUP BY batch_id` + `CASE` aggregation for overall/batch rates, scoped `COUNT`/`CASE` for today's rate, and `GROUP BY ... HAVING` for sub-75% student counts |
| `GET /api/v1/batches` (`batches.py`) | Fired per-batch `BatchStudent.count()` and lazy `batch.teacher` queries inside list comprehension | Uses `joinedload(Batch.teacher)` + 1 grouped count query (`GROUP BY batch_id`) = **2 queries total** |
| `GET /api/v1/notices` (`notices.py`) | Fired 1 `Batch` query per notice inside `_to_notice_out` | Batch-resolves `batch_ids` in a single `.in_(batch_ids)` dictionary lookup |
| `GET /api/v1/attendance/lectures/{id}` & `/history` (`attendance.py`) | Loaded every `Student` in the institute into memory | Filters `Student` strictly to `.in_(student_ids)` present in that lecture's records/entries |

> **Known Follow-Up**: `GET /api/v1/students` (`backend/app/api/v1/students.py`) still computes per-student `attendance_rate` inside a loop over `students` and is queued for the same `GROUP BY` / `v_student_attendance_summary` consolidation if large directories require it.

### 4.3 Transport, Rate Limiting & Telemetry (`backend/app/main.py`)
- **`GZipMiddleware(minimum_size=512)`**: Compresses JSON payloads larger than 512 bytes over the wire.
- **Sliding-Window Per-IP Rate Limiter**: Bounded deque tracking timestamps over a 60-second window per client IP (`rate_limit_rpm = 240`), resetting bucket table safely if keys exceed 10,000 entries, returning HTTP `429` with `Retry-After: 60`, and bypassing `/health*` routes and `ENVIRONMENT="test"`.
- **Observability Headers & Probes**: Attaches `X-Request-ID` and `X-Process-Time-Ms` on every HTTP response, alongside `/health/live` and DB-checked `/health/ready`.

---

## 5. Frontend Caching, Coalescing & Bundle Architecture

### 5.1 Query Hook (`src/hooks/useAppQuery.js`)
- **In-Flight Request Deduplication**: Uses an `inFlightRequests` `Map` so multiple components mounting with the same query key attach to the identical active `Promise` rather than triggering duplicate Supabase/API network requests.
- **Bounded LRU Memory Store**: Replaces unbounded object caches with a `Map` capped at `MAX_CACHE_ENTRIES = 120` and default `DEFAULT_STALE_TIME = 30000` ms; cache hits refresh recency order and evict the oldest entry when full.
- **Stale-While-Revalidate (SWR)**: If cached data exists (even when stale), components render immediately without flashing a blocking skeleton while revalidating in the background.
- **Scoped Invalidation**: `clearAppCache(key, { prefix: true })` evicts matching key families after mutations.

### 5.2 Bundle Code-Splitting (`src/App.jsx` & `vite.config.js`)
- **Lazy Route Loading**: Keeps `/` (`LandingPage`), `/login`, `/register`, `/activate`, and `ProtectedRoute` eager for immediate first paint, while all dashboard routes and `/demo` load lazily via `React.lazy()` wrapped in `<Suspense fallback={<RouteLoader />}>`.
- **Vendor Chunk Isolation (`vite.config.js`)**: Splits `node_modules` into `vendor-react`, `vendor-supabase`, `vendor-motion`, `vendor-charts`, `vendor-pdf` (`jspdf`, `html2canvas`, `dompurify`), and `vendor-icons`.
- **Measured Build Result**: Reduced the main entry bundle (`dist/assets/index-*.js`) from **2,563.11 kB** (`734.87 kB` gzip) to **179.88 kB** (`41.00 kB` gzip).

### 5.3 Bounded Dashboard & Analytics Queries
- **`AdminDashboard.jsx`**: Executes `supabase.rpc('get_admin_dashboard_snapshot', { p_threshold: 75 })` first; if unavailable, falls back to explicit limits (`students.limit(200)`, `batches.limit(50)`, `attendance.gte('date', since90d).limit(500)`) so full historical tables are never pulled into the browser.
- **`AnalyticsPage.jsx`**: Applies explicit `.limit(500)` / `.limit(200)` / `.limit(50)` bounds on student attendance, results, and enrollment queries.

---

## 6. Dual PDF Reporting Strategy
- **Server-Side Dossier (`GET /api/v1/reports/students/{student_id}/pdf`)**: Generates an A4 monochrome attendance report via ReportLab (`backend/app/utils/pdf_generator.py`) with guardian contacts, attendance breakdown, session log, and parent call history, gated by RBAC.
- **Client-Side Quick Export (`src/utils/studentPdfReport.js`)**: Provides offline-capable/instant PDF export directly from browser state using `jspdf` + `jspdf-autotable` (code-split into `vendor-pdf`).
