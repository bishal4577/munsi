# Munsi Phase 2 — Authorization & Access Control

## 1. Ownership Model
- Every financial resource (`accounts`, `categories`, `transactions`, `lending_records`, `lending_repayments`, `borrowing_records`, `borrowing_repayments`, `notifications`, `user_settings`, `security_audit_logs`, `security_alerts`) is owned by a single `user_id`.
- `req.user.id` is populated exclusively from the verified JWT `sub` claim in `authenticate` (`backend/src/middlewares/auth.js`). Client-supplied `userId` fields in request bodies or query strings are ignored.

## 2. Server-Side IDOR Prevention
- All repository methods require `userId` as their first parameter and filter SQL queries with `WHERE user_id = $1` (e.g., `transactionRepository.findById(userId, id, 'expense')`, `lendingRepository.findById(userId, id)`).
- Route `:id` parameters are validated by `validate(uuidParamSchema, 'params')` before controllers or repositories execute, rejecting malformed IDs with `400 VALIDATION_ERROR`.
- Cross-user resource access attempts return `404` without leaking whether the target UUID belongs to another user.

## 3. Incident Administration Isolation
- Incident-response endpoints (`GET /api/v1/security/incidents`, `POST /api/v1/security/incidents`, `POST /api/v1/security/incidents/:id/contain`) are isolated behind `requireIncidentAdmin` (`backend/src/middlewares/incidentAdmin.js`), which performs a constant-time `crypto.timingSafeEqual` check against `process.env.INCIDENT_ADMIN_KEY` (minimum 32 characters; returns `503` if unconfigured and `401` if invalid).
