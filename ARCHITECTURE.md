# IntelliX Systems Design & Scaling Architecture

This document summarizes the production architecture, data boundaries, and scaling optimizations implemented across **Supabase**, **FastAPI**, and the **React/Vite** client.

---

## 1. System Topology (Supabase-Strict Source of Truth)

```text
React 19 + Vite 7 SPA (Lazy Routes + Bounded LRU Cache)
   ├── Direct Supabase SDK (Auth, PostgREST, RPCs, Storage, Realtime)
   │      └── Enforced by Postgres RLS + app_metadata JWT claims
   └── FastAPI Service (/api/v1) [Bearer Supabase JWT]
          ├── Supavisor Transaction Pooler (:6543, NullPool) or Direct Session Pool
          ├── SQL GROUP BY / CASE aggregation endpoints & ReportLab PDF export
          └── GZip compression + Sliding-window rate limiter + /health/ready
```

**Design Invariants**
- **Single Auth Authority**: Authentication, password lifecycle, and session issuance reside strictly in **Supabase Auth**. FastAPI verifies incoming Bearer JWTs via `SUPABASE_JWT_SECRET` (`backend/app/core/security.py`) and exposes no local `/auth/login` or password storage.
- **Role Claim Hygiene**: Server authorization (`backend/app/core/deps.py` and `supabase/migrations/004_scaling_rls_and_rpcs.sql`) reads role claims only from server-controlled `app_metadata` or `public.profiles` — never from user-editable `user_metadata`.
- **Single Database Authority**: FastAPI requires a configured `DATABASE_URL` pointing to Supabase Postgres and returns HTTP `503` if unconfigured at runtime (`backend/app/db/session.py`), avoiding split-brain local database state.

---

## 2. Database & RLS Scaling (`supabase/migrations/004_scaling_rls_and_rpcs.sql`)

| Optimization | Problem Solved | Implementation |
|---|---|---|
| **Scalar `initPlan` RLS** | Per-row re-evaluation of `auth.uid()` / helper functions on large table scans | Policies wrap helper calls in `(SELECT ...)` subqueries; `current_user_role()` & `current_user_institute_id()` read `auth.jwt() -> 'app_metadata'` first |
| **Hardened Functions** | Mutable `search_path` exposure in `SECURITY DEFINER` helpers | Pinned `SET search_path = public, pg_temp` on `current_user_role`, `current_user_institute_id`, `touch_updated_at`, and `verify_invite_code` |
| **Partial & Covering Indexes** | Index bloat on archived batches, used invites, read notifications, and attendance scans | Partial indexes (`WHERE is_archived = FALSE`, `WHERE used_at IS NULL`, `WHERE is_read = FALSE`) and covering index on `attendance_records(institute_id, batch_id, student_id) INCLUDE (status, updated_at)` |
| **SQL Aggregation RPC** | Client-side full-table scans and multi-query waterfalls on dashboard mount | `v_student_attendance_summary` (`security_invoker = true`) and `get_admin_dashboard_snapshot(p_threshold)` compute counts, rates, and sub-75% watchlists in 1 SQL roundtrip |

---

## 3. FastAPI Runtime & Query Scaling (`backend/`)

- **Supavisor Transaction Pooler Support** (`backend/app/db/session.py`): URLs matching `:6543/` or `pgbouncer=true` automatically configure `NullPool` and psycopg `prepare_threshold=None` to prevent prepared-statement collisions across pooled connections. Session/direct URLs enable `pool_pre_ping=True`, `pool_size`, `max_overflow`, `pool_recycle`, and `statement_timeout`.
- **Zero-N+1 SQL Pushdown**:
  - `GET /api/v1/attendance/watchlist` (`backend/app/api/v1/attendance.py`) aggregates attendance counts via a single SQL `JOIN` + `GROUP BY` + `CASE` query instead of per-enrollment loops.
  - `GET /api/v1/analytics/summary` (`backend/app/api/v1/analytics.py`) computes batch and daily totals via SQL `GROUP BY` / `HAVING`.
  - `GET /api/v1/batches` (`backend/app/api/v1/batches.py`) and `GET /api/v1/notices` (`backend/app/api/v1/notices.py`) use `joinedload` and batch `.in_()` lookups.
- **Transport & Resiliency Middleware** (`backend/app/main.py`): `GZipMiddleware(minimum_size=512)`, bounded per-IP sliding-window rate limiter (`rate_limit_rpm`, skipped on `/health*` and `environment=test`), `X-Request-ID` / `X-Process-Time-Ms` telemetry headers, `/health/live`, and `/health/ready` (`SELECT 1` DB check).

---

## 4. Frontend Client & Bundle Scaling (`src/`, `vite.config.js`)

- **In-Flight Request Coalescing & Bounded LRU Cache** (`src/hooks/useAppQuery.js`): Concurrent mounts requesting the same query key share a single in-flight `Promise`, preventing duplicate network calls. Cached entries use a `Map`-backed LRU store capped at `MAX_CACHE_ENTRIES = 120` with stale-while-revalidate refresh semantics and prefix invalidation (`clearAppCache(prefix, { prefix: true })`).
- **Route & Chunk Splitting** (`src/App.jsx`, `vite.config.js`): Dashboard and secondary routes load lazily via `React.lazy()` + `Suspense`, while `manualChunks` separates `vendor-react`, `vendor-supabase`, `vendor-motion`, `vendor-charts`, `vendor-pdf`, and `vendor-icons`.
- **Bounded Client Fallbacks** (`src/pages/dashboard/AdminDashboard.jsx`, `src/pages/dashboard/AnalyticsPage.jsx`): Admin overview calls `supabase.rpc('get_admin_dashboard_snapshot')` first and falls back to 90-day windowed `.limit(500)` queries; student analytics applies explicit `.limit()` caps to attendance and result lookups.
