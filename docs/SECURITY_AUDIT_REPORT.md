# Munsi — Phase 2 Comprehensive Security Audit Report (`SECURITY_AUDIT_REPORT.md`)

**Audit Date:** 2026-12-10  
**Branch:** `feature/phase2-security-hardening` (from `staging`)  
**Scope:** Backend (`backend/`), Web (`frontend/web/`), Mobile (`frontend/mobile/`), PostgreSQL/Supabase migrations, and CI/CD (`.github/workflows/ci.yml`).

---

## Executive Summary & Threat Model

Munsi is a personal finance management platform handling sensitive financial ledgers (`transactions`, `lending_records`, `borrowing_records`) and authentication credentials for ~100 users across Web (`HttpOnly` cookies + CSRF) and Mobile (Bearer JWT + `expo-secure-store`).

Primary threat actors:
1. **Unauthenticated Internet Attackers:** Brute-force/credential stuffing on `/api/v1/auth/login`, rate-limit abuse, malformed UUID/SQLi probes.
2. **Authenticated Malicious Users (IDOR / Privilege Escalation):** Attempting to read/modify/delete another user's expenses, income, lending, borrowing, reports, or settings.
3. **XSS / Token-Theft / Replay Attackers:** Replaying stolen or rotated refresh tokens, or injecting CSV formulas (`=CMD|...`) into exported reports.

---

## Findings Inventory (Actual Code Evidence)

| ID | Severity | Component | Description & Evidence | Status |
| --- | --- | --- | --- | --- |
| **FIND-01** | **High** | `backend/src/middlewares/auth.js`, `auth.service.js` | `jwt.sign` and `jwt.verify` omit explicit `algorithms: ['HS256']`, `issuer`, and `audience` claims. | Planned (Stage 2) |
| **FIND-02** | **High** | `backend/src/services/auth.service.js`, `002_auth_tokens.sql` | Refresh-token rotation revokes the old token, but replaying an already-revoked token only returns `401` without revoking the entire token family or raising a security alert. No session listing/revocation API exists. | Planned (Stage 2) |
| **FIND-03** | **High** | `backend/src/routes/*.js` | Route `:id` params (`expenses/:id`, `lending/:id`, `borrowing/:id`, `transactions/:id`, `categories/:id`, `notifications/:id/read`) are not validated as UUIDs before querying PostgreSQL, risking `22P02` errors; report/transaction query params lack strict Zod validation. | Planned (Stage 2) |
| **FIND-04** | **High** | `backend/package.json`, `frontend/web/package.json` | `npm audit --omit=dev` reports `nodemailer <=10.1.3` (high) and `zod <4.6.6` (high). | Planned (Stage 2/5) |
| **FIND-05** | **Medium** | `backend/src/utils/export.js` | `escapeCsvCell()` does not neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r` characters (CSV Formula Injection). | Planned (Stage 2) |
| **FIND-06** | **Medium** | `backend/src/app.js`, `backend/src/middlewares/rateLimit.js` | `helmet()` uses defaults without explicit API CSP/HSTS configuration; rate limiter lacks strict per-endpoint auth/report limits and does not emit security events on `429`. | Planned (Stage 2/4) |
| **FIND-07** | **Medium** | `backend/src/services/auth.service.js` | No optional TOTP Multi-Factor Authentication (MFA) with hashed one-time recovery codes. | Planned (Stage 2) |
| **FIND-08** | **Medium** | `backend/src/` | No persistent `security_audit_logs` or `security_alerts` tables, cyberattack detection rules, or risk scoring. | Planned (Stage 4) |
| **FIND-09** | **Medium** | `backend/src/config/db.js`, `003_supabase_rls_hardening.sql` | Backend connects as table owner (`postgres`/`munsi_user`), bypassing RLS; runtime authorization depends strictly on repository `user_id` scoping. Audit tables need append-only protection in application APIs. | Planned (Stage 2/4) |
| **FIND-10** | **Low** | `frontend/mobile/node_modules/minimatch` | `npm audit --omit=dev` in `frontend/mobile` reports 3 moderate `minimatch` ReDoS advisories via `@expo/fingerprint` (dev/build tooling). | Accepted Risk (build-time only) |

---

## Prioritized Remediation Plan
1. **Stage 2:** Fix FIND-01, FIND-02, FIND-03, FIND-04, FIND-05, FIND-06, FIND-07 (JWT pinning, refresh-token family reuse detection, session management, optional TOTP MFA, UUID/query validation, CSV formula neutralization, upgraded `nodemailer` & `zod`, SQL migration `004_phase2_security.sql`).
2. **Stage 3:** Harden Web & Mobile clients (open-redirect guards, sanitized error logging, MFA & session UI support).
3. **Stage 4:** Build `backend/src/security/` (Detection Engine, Risk Scoring, Audit Logging, Security Alerts).
4. **Stage 5–8:** CI DevSecOps (`npm audit`, secret scan), OWASP/IDOR/SQLi/XSS/CSRF security test suite, Incident Response endpoints & plan, Backup restoration test, and Phase 2 final assessment.
