# Munsi — Production Deployment Guide (~100 Users)

## Recommended Production Architecture

| Component        | Recommended Provider                | Notes                                                                                   |
| ---------------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| **Database**     | Supabase PostgreSQL (or Neon / RDS) | Enable SSL (`DB_SSL=true`), daily automated backups, `DB_POOL_MAX=10`                   |
| **Backend API**  | Render (Node.js Web Service)        | Build: `npm install`, Start: `npm start`, Health Check: `/api/v1/health`                |
| **Web Frontend** | Vercel                              | Root Directory: `frontend/web`, Build: `npm run build`, Output: `dist`                  |
| **Mobile App**   | Expo EAS (`eas build`)              | Build Android AAB/APK and iOS IPA with `EXPO_PUBLIC_API_BASE_URL` pointing to HTTPS API |

---

## Required Production Environment Variables (Backend)

- `NODE_ENV=production`
- `PORT=5000` (or provider-assigned port)
- `DATABASE_URL=<managed-postgres-connection-string>`
- `DB_SSL=true`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, `CSRF_SECRET` (strong 64-char random secrets)
- `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
- `WEB_APP_URL=https://your-vercel-domain.vercel.app`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

## Database Migrations in Production

Run migrations before or during release:

```bash
npm --prefix backend run migrate
```

## Automated Database Backup Strategy

1. Enable managed provider daily snapshots (e.g., Supabase automated daily backups with point-in-time recovery).
2. Supplement with the scheduled `pg_dump` script at `backend/scripts/backup_db.sh` (compresses daily dumps and retains 14 days).
