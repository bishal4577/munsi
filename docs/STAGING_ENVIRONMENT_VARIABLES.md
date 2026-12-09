# Munsi — Staging Environment Variables

> **Security Rule:** Never commit real secrets, passwords, or `.env.staging` files. Generate unique 64-character random secrets for staging (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

## Backend (Render — `munsi-staging-api`)

| Variable                                              | Required    | Staging Value / Example                                                                                               |
| ----------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                            | Yes         | `staging` (enforces secret validation & `SameSite=None; Secure` cookies)                                              |
| `PORT`                                                | Yes         | Assigned by Render (`10000`)                                                                                          |
| `DATABASE_URL`                                        | Yes         | Supabase **Session Pooler** URI (`postgresql://postgres.<ref>:<pw>@aws-0-<region>.pooler.supabase.com:5432/postgres`) |
| `DB_SSL`                                              | Yes         | `true`                                                                                                                |
| `DB_SSL_REJECT_UNAUTHORIZED`                          | No          | `false` (or `true` when providing Supabase CA cert)                                                                   |
| `DB_POOL_MIN` / `DB_POOL_MAX`                         | No          | `2` / `10`                                                                                                            |
| `JWT_ACCESS_SECRET`                                   | Yes         | Unique 64-hex random string                                                                                           |
| `JWT_REFRESH_SECRET`                                  | Yes         | Unique 64-hex random string                                                                                           |
| `COOKIE_SECRET`                                       | Yes         | Unique 64-hex random string                                                                                           |
| `CSRF_SECRET`                                         | Yes         | Unique 64-hex random string                                                                                           |
| `CORS_ORIGINS`                                        | Yes         | `https://<your-vercel-staging-url>`                                                                                   |
| `WEB_APP_URL`                                         | Yes         | `https://<your-vercel-staging-url>`                                                                                   |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Recommended | Sandbox SMTP (e.g., Mailtrap / Ethereal)                                                                              |
| `EMAIL_FROM`                                          | No          | `staging-noreply@munsi.example`                                                                                       |
| `ENABLE_REMINDER_JOB`                                 | No          | `false` (keeps background reminder scheduler disabled in staging unless testing reminders)                            |

## Web Frontend (Vercel — Preview / `staging` branch)

- `VITE_API_BASE_URL=https://<your-render-staging-url>/api/v1`

## Mobile App (Expo EAS — `preview` profile in `eas.json`)

- `EXPO_PUBLIC_API_BASE_URL=https://<your-render-staging-url>/api/v1` (public API URL only—never put private secrets in `EXPO_PUBLIC_*`)
