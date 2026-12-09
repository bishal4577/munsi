# Munsi — Staging Implementation Audit (`STAGING_IMPLEMENTATION_AUDIT.md`)

**Audit Date:** 2026-12-09  
**Scope:** Full repository inspection prior to implementing the isolated Staging environment (`Vercel` + `Render` + `Supabase` + `Expo EAS` + `GitHub Actions`).

---

## 1. Existing Configuration Inventory

| Area               | Current State                                                                                                | File(s)                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo**       | Independent npm packages (`backend`, `frontend/web`, `frontend/mobile`)                                      | [package.json](file:///d:/Munsi/package.json)                                                                                                  |
| **Backend Env**    | Supports `development`, `production`, `test`; `requireSecret()` only enforces in `production`                | [env.js](file:///d:/Munsi/backend/src/config/env.js)                                                                                           |
| **Database Pool**  | `pg.Pool` supporting `DATABASE_URL` or `DB_*`, `DB_SSL=true` (`rejectUnauthorized: false`)                   | [db.js](file:///d:/Munsi/backend/src/config/db.js)                                                                                             |
| **Migrations**     | Idempotent SQL runner with `001_initial_schema.sql`, `002_auth_tokens.sql`, `003_supabase_rls_hardening.sql` | [migrate.js](file:///d:/Munsi/backend/src/database/migrate.js)                                                                                 |
| **Seeds**          | Development seed only (`demo@munsi.local`)                                                                   | [dev_seed.js](file:///d:/Munsi/backend/src/database/seeds/dev_seed.js)                                                                         |
| **Auth & Cookies** | JWT + refresh rotation; `HttpOnly` cookies + `X-CSRF-Token` for Web; Bearer for Mobile                       | [auth.controller.js](file:///d:/Munsi/backend/src/controllers/auth.controller.js), [csrf.js](file:///d:/Munsi/backend/src/middlewares/csrf.js) |
| **CORS & Headers** | `helmet()`, `cors({ origin: env.security.corsOrigins, credentials: true })`, `morgan`                        | [app.js](file:///d:/Munsi/backend/src/app.js)                                                                                                  |
| **Server & Jobs**  | `app.listen(PORT)` without explicit `0.0.0.0` or graceful shutdown; `startReminderScheduler()`               | [server.js](file:///d:/Munsi/backend/src/server.js), [repaymentReminder.job.js](file:///d:/Munsi/backend/src/jobs/repaymentReminder.job.js)    |
| **Web Frontend**   | Vite + React 19; consumes `VITE_API_BASE_URL`; `withCredentials: true` + `X-CSRF-Token`                      | [httpClient.js](file:///d:/Munsi/frontend/web/src/services/api/httpClient.js), [vite.config.js](file:///d:/Munsi/frontend/web/vite.config.js)  |
| **Mobile App**     | Expo SDK 58; consumes `EXPO_PUBLIC_API_BASE_URL`; `expo-secure-store`; no `eas.json` yet                     | [app.json](file:///d:/Munsi/frontend/mobile/app.json), [apiClient.js](file:///d:/Munsi/frontend/mobile/src/services/apiClient.js)              |
| **CI/CD**          | GitHub Actions runs on `main` only; no `staging` or `feature/*` branch rules or mobile bundle check          | [ci.yml](file:///d:/Munsi/.github/workflows/ci.yml)                                                                                            |

---

## 2. Missing Staging Requirements & Deployment Blockers

1. **CRITICAL — `NODE_ENV=staging` Not Enforced in `env.js`**:
   `requireSecret()` only throws when `isProduction === true`. Under `NODE_ENV=staging`, missing secrets silently fall back to development strings (`dev_only_*`).
2. **CRITICAL — Cross-Origin Cookies Broken in Staging (`auth.controller.js`)**:
   `setAuthCookies` and `clearAuthCookies` check `env.isProduction` for `secure: true` and `sameSite: 'none'`. Under `NODE_ENV=staging`, cookies default to `sameSite: 'lax', secure: false`, which browsers block across Vercel (`*.vercel.app`) ↔ Render (`*.onrender.com`).
3. **Missing `trust proxy` in Express (`app.js`)**:
   Behind Render's reverse proxy, `app.set('trust proxy', 1)` is needed for accurate client IP detection and HTTPS awareness.
4. **Missing Graceful Shutdown & `0.0.0.0` Bind (`server.js`)**:
   Render sends `SIGTERM` on zero-downtime deploys; `server.js` must close the HTTP server, stop `setInterval` timers, and drain `pg.Pool`.
5. **Missing Rate Limiting (`app.js`)**:
   No rate limiting is currently applied to `/api/v1/auth/*` or `/api/v1/*`.
6. **Health Check Status (`app.js`)**:
   `/api/v1/health` returns HTTP `200` even when `dbStatus === 'unavailable'`; should return `503` when DB is unreachable.
7. **Missing Provider Configs**:
   No `render.yaml`, `frontend/web/vercel.json` (SPA rewrites), `frontend/mobile/eas.json` (`development`, `preview`, `production`), `.env.staging.example` files, or `staging_seed.js`.
8. **CI Workflow Scope**:
   `.github/workflows/ci.yml` only triggers on `main` and does not validate Expo config or Metro bundling.

---

## 3. Security Risks Identified

- **Secret Fallback Risk in Staging**: Must fail fast if any JWT/cookie/CSRF secret is missing or uses a `dev_only_*` placeholder when `NODE_ENV=staging`.
- **Staging Email/Notification Leakage**: Scheduled repayment reminder job and SMTP emails must be gated/sandboxed in staging so real users are never emailed.
- **`.gitignore` Verification**: `.env`, `.env.local`, `.env.*.local` are ignored, and we will also ignore `.env.staging` / `.env.production` while committing only `*.example` files with placeholders.

---

## 4. Files to Modify & Create

- **Modify**: `backend/src/config/env.js`, `backend/src/app.js`, `backend/src/server.js`, `backend/src/controllers/auth.controller.js`, `backend/src/jobs/repaymentReminder.job.js`, `.gitignore`, `.github/workflows/ci.yml`, `backend/package.json`.
- **Create**: `backend/src/middlewares/rateLimit.js`, `backend/.env.staging.example`, `backend/src/database/seeds/staging_seed.js`, `render.yaml`, `frontend/web/.env.staging.example`, `frontend/web/vercel.json`, `frontend/mobile/.env.staging.example`, `frontend/mobile/eas.json`, `backend/src/tests/staging.test.js`, plus the 6 staging docs in `docs/`.
