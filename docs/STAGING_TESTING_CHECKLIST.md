# Munsi — Staging Testing Checklist

## Automated Pre-Deploy Checks

- [ ] `npm --prefix backend run lint` passes
- [ ] `npm --prefix backend test` passes (includes `staging.test.js`, `auth.test.js`, `finance.test.js`, `money.test.js`, `health.test.js`)
- [ ] `npm --prefix backend run load-test` passes (30 concurrent users, 0 errors)
- [ ] `npm --prefix frontend/web run lint && npm --prefix frontend/web test && npm --prefix frontend/web run build` passes
- [ ] `npm --prefix frontend/mobile run lint && npx expo export --platform android` passes

## Live Staging Smoke Tests (After Render + Vercel + EAS Deploy)

- [ ] `GET https://<render-staging-url>/api/v1/health` returns `200` with `environment: "staging"` and `database: "ok"`
- [ ] Web login on `https://<vercel-staging-url>` sets `munsi_access_token` (`HttpOnly; Secure; SameSite=None`) and `munsi_csrf_token`
- [ ] Creating an expense/income/lending record works with `X-CSRF-Token` and persists to Supabase staging DB
- [ ] Financial formulas match (`Available Balance`, `Outstanding Lent`, `Outstanding Borrowed`, `Net Financial Position`)
- [ ] Mobile preview APK logs in via `Authorization: Bearer` and syncs with the same staging database
