# Munsi Phase 2 — Backup & Recovery Security

## 1. Database Backup Strategy (Supabase PostgreSQL)
- **Automated Backups:** Supabase manages daily automated backups (and Point-in-Time Recovery on Pro/Team tiers).
- **Schema Reproducibility:** All schema objects (`001_initial_schema.sql` through `004_phase2_security.sql`) are version-controlled in `backend/src/database/migrations/` and applied idempotently via `npm run migrate`.
- **Logical Dump Procedure (Read-Only):**
  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f munsi_backup_$(date +%Y%m%d).dump
  ```
  - Encrypt backup files at rest before off-site storage (`gpg --symmetric --cipher-algo AES256`).
  - Never commit `.dump` or `.sql` backup artifacts to Git.

## 2. Recovery Verification & Targets
- **Restore Procedure:** Restore into an isolated staging/recovery database (`pg_restore --clean --if-exists -d "$RECOVERY_DATABASE_URL" munsi_backup.dump`), verify table counts and `rowsecurity = true` on `pg_tables`, then run `npm --prefix backend run migrate` to confirm migration parity.
- **Target Objectives (for ~100-user Phase 1/2 footprint):**
  - **RPO (Recovery Point Objective):** <= 24 hours (daily automated backup) or minutes with PITR enabled.
  - **RTO (Recovery Time Objective):** <= 60 minutes (restore dump + verify migrations + redeploy Render/Vercel).
