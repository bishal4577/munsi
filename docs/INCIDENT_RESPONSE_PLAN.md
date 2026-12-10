# Munsi Phase 2 — Incident Response Plan

## 1. Containment Capabilities (`backend/src/security/incidents/`)
Munsi provides authenticated incident-admin endpoints protected by `INCIDENT_ADMIN_KEY` (`X-Admin-API-Key` header, constant-time comparison):
- `GET /api/v1/security/incidents` — List open/investigating/contained/resolved incidents.
- `POST /api/v1/security/incidents` — Record a new security incident.
- `POST /api/v1/security/incidents/:id/contain` — Execute immediate containment for a user UUID:
  1. Revokes all active refresh tokens (`revokeAllUserRefreshTokens`).
  2. Optionally disables the user account (`is_active = false`).
  3. Records a `critical` incident in `security_incidents` with `containment_actions`.
  4. Emits a `SECURITY_CONTAINMENT_EXECUTED` audit event.

## 2. Response Playbook
1. **Detect:** Alert raised in `security_alerts` (e.g., `REFRESH_TOKEN_REUSE` or `AUTH_BRUTE_FORCE`) or Render structured `SECURITY_EVENT` log.
2. **Contain:** Call `POST /api/v1/security/incidents/:userId/contain` with `X-Admin-API-Key`. If signing keys are suspected compromised, rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` in Render immediately.
3. **Eradicate & Recover:** Reset affected user passwords, re-enable account after verification, and confirm no anomalous `security_audit_logs` entries remain.
4. **Post-Incident:** Update incident status and document root cause.
