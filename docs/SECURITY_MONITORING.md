# Munsi Phase 2 — Security Monitoring & Audit Logging

## 1. Structured Security Audit Logging (`backend/src/security/audit/`)
- Every authentication, MFA, session revocation, containment, and detection event is persisted to `security_audit_logs`.
- In deployed environments (`staging`, `production`), `auditService.logSecurityEvent` also emits single-line structured JSON (`type: 'SECURITY_EVENT'`) to stdout for Render log aggregation.
- `sanitizeMetadata` strips sensitive keys (`password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `cookie`, `csrfToken`, `mfaSecret`, `recoveryCodes`) recursively before logging or persistence.

## 2. User Security Center APIs (`/api/v1/security`)
- `GET /api/v1/security/events`: Lists the authenticated user's recent security audit events.
- `GET /api/v1/security/alerts`: Lists security alerts for the authenticated user (filterable by `status`).
- `PATCH /api/v1/security/alerts/:id/acknowledge`: Marks an alert as acknowledged by its owner.
