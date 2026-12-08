# Munsi — Stage-by-Stage Implementation Log

This document records what was built, architectural decisions, and key verification outcomes for every implementation stage of **Munsi**.

---

## Stage 1 — Project Foundation

### What Was Implemented

- **Monorepo & Git**: Initialized Git (`main`), `.gitignore`, root `package.json` with convenience scripts (`dev:backend`, `dev:web`, `dev:mobile`, `lint`, `format`, `format:check`), Prettier config, and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- **Backend (`backend/`)**: Node.js + Express app (`src/app.js`, `src/server.js`) with `helmet`, `cors`, `cookie-parser`, `morgan`, `pg`, `zod`, `bcryptjs`, `jsonwebtoken`, `decimal.js`, ESLint 9, Jest, Supertest, and `GET /api/v1/health`.
- **Web (`frontend/web/`)**: React 19 + Vite 6 SPA, React Router, Axios, Recharts, Lucide React, Zod, `decimal.js`, CSS design tokens (`variables.css`, `themes.css`, `globals.css`, `animations.css`), ESLint, Vitest, and React Testing Library.
- **Mobile (`frontend/mobile/`)**: React Native + Expo SDK 52, React Navigation, React Native Paper, Axios, `expo-secure-store`, `decimal.js`, light/dark theme definitions, and ESLint.

### Key Architectural Decisions

- Kept independent `node_modules` per workspace (`backend`, `frontend/web`, `frontend/mobile`) so React 19 (web) and React 18.3.1 (Expo SDK 52) do not conflict.
- Used CommonJS in `backend/` for straightforward Jest + Supertest compatibility without experimental ESM flags.

---

## Stage 2 — Database and Backend Foundation

### What Was Implemented

- **Local PostgreSQL Infrastructure**: Added root `docker-compose.yml` for local PostgreSQL 16 development and testing.
- **Environment & Database Configuration (`backend/src/config/`)**:
  - `env.js`: Validates and normalizes environment variables at startup.
  - `db.js`: Configures `pg.Pool` connection pooling, parameterized `query()` helper, and `withTransaction()` helper (`BEGIN` / `COMMIT` / `ROLLBACK`) for atomic multi-table operations.
- **PostgreSQL Schema & Migrations (`backend/src/database/`)**:
  - `migrations/001_initial_schema.sql`: Creates all 11 core tables (`users`, `user_settings`, `accounts`, `categories`, `contacts`, `transactions`, `lending_records`, `lending_repayments`, `borrowing_records`, `borrowing_repayments`, `notifications`) plus `schema_migrations` tracking.
  - `migrations/002_auth_tokens.sql`: Adds `refresh_tokens` and `password_reset_tokens` / `email_verification_tokens` for secure session rotation, email verification, and password reset.
  - `migrate.js`: Idempotent SQL migration runner executed via `npm run migrate`.
  - `seeds/dev_seed.js`: Development-only seed script (never mixed into production).
- **Centralized Error Handling & Middlewares (`backend/src/middlewares/`, `backend/src/utils/`)**:
  - `AppError.js` & `errorHandler.js`: Structured operational errors mapped to proper HTTP status codes without leaking stack traces in production.
  - `validate.js`: Zod request body/query/params validation middleware.
  - `auth.js`: Supports both **Web** (`HttpOnly` access cookie) and **Mobile** (`Authorization: Bearer <token>`), attaching `req.user` (`{ id, email }`).
  - `csrf.js`: Double-submit CSRF protection for cookie-authenticated state-changing web requests (skipped for Bearer-authenticated mobile requests).
- **Authentication Module (`backend/src/modules` / layered `routes -> controllers -> services -> repositories`)**:
  - Endpoints: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/refresh`, `GET /api/v1/auth/me`, `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `PUT /api/v1/auth/change-password`.
  - Automatically provisions default `user_settings`, a default primary `account` (`Opening Balance = 0.00`), and default income/expense `categories` inside a single PostgreSQL transaction upon user registration.
  - Email delivery abstracted in `services/email.service.js` (uses SMTP via Nodemailer when configured, or logs a clear warning in development).
