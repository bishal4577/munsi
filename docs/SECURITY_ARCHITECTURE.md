# Munsi Phase 2 — Security Architecture

## 1. Overview & Threat Model
Munsi is a cross-platform personal finance platform targeting ~100 initial users (20–30 concurrent) across React 19 + Vite (Vercel), Expo SDK 58 React Native (EAS), Node.js/Express REST API (Render), and PostgreSQL (Supabase).

## 2. Layered Defense-in-Depth Architecture
```
[Web Browser (Vercel)] ──HttpOnly Cookie + X-CSRF-Token──┐
                                                           ├──▶ [Express API (Render)] ──SSL/TLS Pool──▶ [Supabase PostgreSQL + RLS]
[Mobile App (Expo)]    ──Bearer JWT + SecureStore─────────┘
```

### Layer 1: Transport & Edge Security
- HTTPS enforced on Vercel, Render, and Expo non-development builds (`globalThis.__DEV__ === false` rejects non-`https://` `EXPO_PUBLIC_API_BASE_URL`).
- Strict CORS origin allowlisting (`isOriginAllowed`) with `credentials: true`.
- Helmet HTTP security headers (`default-src 'none'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, HSTS in deployed environments) + Vercel response headers (`Permissions-Policy`, `X-Content-Type-Options: nosniff`).

### Layer 2: Authentication & Session Security
- `HS256` JWTs signed/verified with explicit `algorithm`, `issuer: 'munsi-api'`, `audience: 'munsi-clients'`, and UUID `sub` validation.
- Refresh token rotation with `family_id` tracking and automatic family revocation on token reuse.
- Optional RFC 6238 TOTP MFA with 8 hashed one-time recovery codes.

### Layer 3: Authorization & Input Validation
- Every protected route enforces `authenticate` (`req.user.id` derived solely from verified JWT `sub`).
- Route `:id` UUIDs and query/body payloads validated via Zod (`validate(uuidParamSchema, 'params')`).
- Repositories enforce `WHERE user_id = $1` on every query.

### Layer 4: Detection, Audit & Incident Response
- `backend/src/security/audit/`: immutable audit log persistence (`security_audit_logs`) with sensitive-key redaction.
- `backend/src/security/detection/`: sliding-window rule engine (`AUTH_BRUTE_FORCE`, `REFRESH_TOKEN_REUSE`, `MFA_VERIFICATION_FAIL`, `AUTHZ_IDOR_PROBE`, `RATE_LIMIT_ABUSE`, `REPORT_EXPORT_SPIKE`).
- `backend/src/security/alerts/`: deduplicated per-user alerts (`security_alerts`).
- `backend/src/security/incidents/`: `INCIDENT_ADMIN_KEY`-protected containment APIs (`security_incidents`).
