# Munsi — Staging Rollback Guide

## 1. Rollback Backend (Render)

1. Open **Render Dashboard → `munsi-staging-api` → Events / Deploys**.
2. Select the previous known-good deploy and click **Rollback to this deploy**.
3. Alternatively, revert the offending commit on the `staging` branch (`git revert <sha> && git push origin staging`).

## 2. Rollback Web Frontend (Vercel)

1. Open **Vercel Dashboard → Project → Deployments**.
2. Locate the previous working Preview deployment on `staging` and promote/redeploy it, or revert the commit on `staging`.

## 3. Rollback Database Schema Changes

Because `migrate.js` tracks applied files in `schema_migrations` using forward-only SQL migrations:

1. Take a snapshot in **Supabase Dashboard → Database → Backups** before any destructive schema change.
2. To undo a bad migration, author a new compensating migration (e.g., `004_revert_change.sql`) rather than deleting applied rows from `schema_migrations`.
