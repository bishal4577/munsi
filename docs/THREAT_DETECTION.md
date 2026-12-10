# Munsi Phase 2 — Cyber Threat Detection Engine

## 1. Architecture
Located in `backend/src/security/detection/`:
- `detection.rules.js`: Declarative rule catalog with threshold, window, severity, risk score, cooldown, and recommended response.
- `detection.service.js`: Sliding-window counter (`signalCounters`) that evaluates incoming security signals, persists an audit log via `auditService`, and raises deduplicated alerts via `alertService` when thresholds are met.

## 2. Detection Rules
| Rule Key | Severity | Risk Score | Threshold / Window | Cooldown | Trigger |
|---|---|---|---|---|---|
| `AUTH_BRUTE_FORCE` | `high` | 70 | 5 events / 10 min | 15 min | Repeated failed login attempts |
| `REFRESH_TOKEN_REUSE` | `critical` | 95 | 1 event / 60 min | 5 min | Replay of a revoked refresh token |
| `MFA_VERIFICATION_FAIL` | `high` | 75 | 5 events / 10 min | 15 min | Repeated invalid TOTP / recovery codes |
| `AUTHZ_IDOR_PROBE` | `medium` | 60 | 5 events / 10 min | 15 min | Repeated unauthorized / cross-user lookups |
| `RATE_LIMIT_ABUSE` | `medium` | 50 | 3 events / 10 min | 15 min | Repeated `429 RATE_LIMITED` responses |
| `REPORT_EXPORT_SPIKE` | `medium` | 55 | 15 events / 10 min | 15 min | Unusual volume of report exports |
