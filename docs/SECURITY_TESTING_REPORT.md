# Munsi Phase 2 — Security Testing Report

## 1. Automated Backend Security & Integration Tests (`backend/src/tests/`)
- `security.test.js` (12 tests):
  - Rejects unsigned `alg:none` JWTs (`401 INVALID_TOKEN`).
  - Rejects JWTs with wrong `issuer` or `audience` (`401 INVALID_TOKEN`).
  - Verifies strict Helmet headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Content-Security-Policy: default-src 'none'`).
  - Rejects malformed UUID route params and harmless SQLi probes (`' OR '1'='1`) with `400 VALIDATION_ERROR` before repository calls.
  - Neutralizes CSV formula injection (`=`, `+`, `-`, `@`).
  - Verifies cross-user IDOR isolation on expenses, lending, and settings updates.
  - Verifies refresh token reuse detection revokes token family and raises `REFRESH_TOKEN_REUSE` critical alert.
  - Verifies active session listing (`isCurrent`) and session revocation.
  - Verifies RFC 6238 TOTP generation and constant-time verification.
  - Verifies `AUTH_BRUTE_FORCE` alert generation after threshold signals.
  - Verifies `INCIDENT_ADMIN_KEY` protection and account containment (`revokeAllUserRefreshTokens` + `setUserActiveStatus(false)`).
- Existing suites (`auth.test.js`, `finance.test.js`, `staging.test.js`, `health.test.js`, `money.test.js`) all updated/verified with mocked DB & repositories (`6 suites, 41 tests`).

## 2. Automated Web Security & Component Tests (`frontend/web/src/tests/`)
- `security.test.jsx` (3 tests): verifies `withCredentials: true`, `timeout: 15000`, `X-CSRF-Token` attachment from cookies, and zero `Authorization` header read from `localStorage`.
- Existing suites (`ExpensesView.test.jsx`, `DashboardView.test.jsx`, `App.test.jsx`): `4 files, 6 tests`.

## 3. Supabase Staging Database Verification
- Applied `004_phase2_security.sql` cleanly via `npm --prefix backend run migrate`.
- Verified `rowsecurity = true` on `users`, `refresh_tokens`, `mfa_recovery_codes`, `security_audit_logs`, `security_alerts`, and `security_incidents`.
