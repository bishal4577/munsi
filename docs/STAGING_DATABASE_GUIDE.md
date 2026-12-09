# Munsi — Staging Database Guide (Supabase)

## Connection Strategy

- **Render** connects over IPv4. Use Supabase's **Session Pooler** (`aws-0-<region>.pooler.supabase.com:5432`, user `postgres.<project-ref>`) with `DB_SSL=true`.
- If your database password contains special characters (`@`, `#`, `:`, `/`), URL-encode them in `DATABASE_URL` (e.g., `@` → `%40`).

## Running Migrations

```bash
npm --prefix backend run migrate
```

Applied migrations are tracked in `schema_migrations`:

1. `001_initial_schema.sql` (11 core tables, UUID PKs, `NUMERIC(14,2)`, indexes, `updated_at` triggers)
2. `002_auth_tokens.sql` (`refresh_tokens`, `auth_action_tokens`)
3. `003_supabase_rls_hardening.sql` (enables RLS on all 14 `public` tables)

## Synthetic Staging Seed (Optional)

```bash
NODE_ENV=staging npm --prefix backend run seed:staging
```

Creates a single fictional QA account (`staging.tester@munsi.example` / `StagingTest#2026!`) with fictional transactions and a partially paid lending record. Never copy production data into staging.
