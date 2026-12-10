# Munsi Phase 2 — Database Security

## 1. PostgreSQL Connection & TLS
- Uses `pg.Pool` (`backend/src/config/db.js`) with parameterized SQL queries (`$1, $2, ...`) across all repositories.
- Staging/production connections to Supabase Session Pooler (`port 5432`) use `DB_SSL=true`.
- Pool limits (`DB_POOL_MIN`, `DB_POOL_MAX`) prevent connection exhaustion.

## 2. Schema Hardening & Row-Level Security (RLS)
Migrations applied sequentially on Supabase staging PostgreSQL (`001` through `004`):
- `003_supabase_rls_hardening.sql`: Enabled RLS on all Phase 1 tables (`users`, `user_settings`, `accounts`, `categories`, `transactions`, `contacts`, `lending_records`, `lending_repayments`, `borrowing_records`, `borrowing_repayments`, `notifications`, `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`).
- `004_phase2_security.sql`: Added `mfa_recovery_codes`, `security_audit_logs`, `security_alerts`, `security_incidents`, plus session metadata columns on `refresh_tokens` (`family_id`, `ip_address`, `user_agent`, `last_used_at`) and MFA columns on `users`.
- Verified via `pg_tables` on Supabase staging: `rowsecurity = true` on `users`, `refresh_tokens`, `mfa_recovery_codes`, `security_audit_logs`, `security_alerts`, and `security_incidents`.

## 3. Note on Custom JWT Auth & Privileged Pool Role
- Munsi uses custom `HS256` JWT authentication rather than Supabase Auth (`auth.uid()`).
- Because the backend connects with the Postgres pooler role, **application-layer `WHERE user_id = $1` enforcement** remains mandatory on all queries, while RLS blocks unauthorized PostgREST/anon access if exposed.

## 4. Audit Immutability
- Users can read their own `security_audit_logs` (`GET /api/v1/security/events`) and acknowledge their own `security_alerts` (`PATCH /api/v1/security/alerts/:id/acknowledge`). No API endpoint exists to modify or delete audit logs.
