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

---

## Stage 3 — Financial Backend Modules

### What Was Implemented

- **Decimal-Safe Financial Engine (`backend/src/utils/money.js`)**:
  - Uses `decimal.js` for all arithmetic and authoritative `computeFinancialPosition()` calculations (`Available Balance`, `Outstanding Money Lent`, `Outstanding Money Borrowed`, `Net Financial Position`).
- **Expenses & Income (`routes/expense.routes.js`, `routes/income.routes.js`)**:
  - Full CRUD with search, filtering (category, date range, amount range, payment method, source), sorting, pagination, and category type verification (`expense` vs `income`).
- **Lending, Borrowing & Repayments (`routes/lending.routes.js`, `routes/borrowing.routes.js`)**:
  - Atomic PostgreSQL transactions (`SELECT ... FOR UPDATE` row locking) for recording lending/borrowing and partial/full repayments.
  - Prevents over-repayments (`OVERPAYMENT_NOT_ALLOWED`), invalid due dates, and duplicate submissions via `idempotency_key` (`DUPLICATE_REPAYMENT`).
  - Records corresponding entries in `transactions` (`lending`, `borrowing`, `lending_repayment`, `borrowing_repayment`) so repayments are never miscounted as income or expenses.
- **Unified Transactions, Categories, Settings & Notifications**:
  - `transactions.routes.js`: Unified paginated/searchable ledger across all 6 transaction types.
  - `category.routes.js`: Custom categories with safe deletion (soft-archives when referenced by transactions).
  - `settings.routes.js`: Theme, currency, date format, notification flags, and primary account `openingBalance`.
  - `notification.routes.js`: List, filter unread, mark single/all as read.
- **Dashboard & Reports (`routes/dashboard.routes.js`, `routes/report.routes.js`)**:
  - `dashboard/summary` and `dashboard/analytics` (monthly Income vs Expenses, category breakdown, spending summaries, pending/overdue/upcoming repayments).
  - `reports/expenses`, `reports/income`, and `reports/financial-summary` with JSON, CSV, and `pdfkit` PDF exports.

---

## Stage 4 — Web Frontend

### What Was Implemented

- **HTTP & Auth Infrastructure (`frontend/web/src/services/api/`, `src/context/`)**:
  - `httpClient.js`: Axios client with `withCredentials: true`, automatic `X-CSRF-Token` header attachment from `munsi_csrf_token` cookie, and 401 refresh-token retry interceptor.
  - `ThemeContext.jsx`, `AuthContext.jsx`, `ToastContext.jsx`: Light/Dark/System theme synchronization (`color-scheme: light dark` + `light-dark()`), session hydration, and toast feedback.
- **Design System & Layout (`src/styles/`, `src/components/common/`, `src/layouts/`)**:
  - Reusable `Button`, `Card`, `Modal` (native `<dialog>` + `showModal()`), `ConfirmDialog`, `Badge`, `StateMessage`, `Pagination`, and responsive `AppLayout` with collapsible sidebar and mobile drawer.
- **Views (`src/views/`, `src/features/`)**:
  - Auth views (`LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`).
  - `DashboardView` with 6 financial position KPIs, 4 spending summary pills, Recharts Income vs Expenses bar chart & Category-wise pie chart, date presets + custom range, recent transactions, and repayment reminders.
  - `ExpensesView`, `IncomeView`, `LendingView`, `BorrowingView` (via shared `DebtLedgerView`), `TransactionsView`, `ReportsView` (with CSV & PDF download), and `SettingsView` (Preferences, Categories, Profile & Security, Notifications).

---

## Stage 5 — Mobile Frontend

### What Was Implemented

- **Secure Auth & API Infrastructure (`frontend/mobile/src/services/`, `src/context/`)**:
  - `secureStorage.js`: `expo-secure-store` wrapper for `accessToken`, `refreshToken`, and theme preference.
  - `apiClient.js`: Axios client attaching `Authorization: Bearer <token>` and rotating refresh tokens on 401.
  - `ThemeContext.js` & `AuthContext.js`: Light/Dark/System theme switching via React Native Paper MD3 themes.
- **Native Screens & Navigation (`src/screens/`, `src/navigation/`, `src/components/`)**:
  - Auth stack (`LoginScreen`, `RegisterScreen`) with `KeyboardAvoidingView`.
  - Bottom tab navigation (`DashboardScreen`, `LedgerScreen` for Spend/Earn/Lent/Borrowed + repayments, `TransactionsScreen`, `ReportsScreen`, `SettingsScreen`) plus floating `QuickAddFab`.

---

## Stage 6 — Integration

### What Was Implemented

- **End-to-End Verification Flow**: Added `VerifyEmailView.jsx` (`/verify-email`) in Web frontend to complete the email verification link flow generated by `email.service.js`.
- **Scheduled Repayment Reminder Job**: Added `backend/src/jobs/repaymentReminder.job.js` (`startReminderScheduler()`) wired into `server.js` to generate deduplicated upcoming and overdue repayment notifications in PostgreSQL.
- **Cross-Platform API Alignment**: Verified consistent payload/response contracts across Web (`httpClient.js` + `HttpOnly` cookies + CSRF) and Mobile (`apiClient.js` + Bearer JWT + `expo-secure-store`).

---

## Stage 7 — Testing and Optimization

### What Was Implemented

- **Web UI Component Tests (`frontend/web/src/tests/`)**: Added React Testing Library + Vitest tests for `DashboardView` and `ExpensesView`.
- **Concurrent Load Test (`backend/src/tests/loadTest.js`)**: Added a 30-concurrent-user load test script (`npm --prefix backend run load-test`) measuring average and p95 latency.
- **Bundle Optimization (`frontend/web/vite.config.js`)**: Added Rollup `manualChunks` splitting (`react-vendor`, `charts`) to keep production JS chunks modular and fast to cache.

---

## Stage 8 — Production Preparation

### What Was Implemented

- **Documentation Suite (`docs/`)**: Completed `DEVELOPMENT_GUIDE.md`, `DEPLOYMENT_GUIDE.md`, `USER_GUIDE.md`, and updated `README.md`.
- **Production Container & Backups**: Added `backend/Dockerfile` (with `/api/v1/health` `HEALTHCHECK`) and `backend/scripts/backup_db.sh` for automated compressed `pg_dump` backups with retention pruning.
- **Final Verification**: Verified formatting, ESLint across backend/web/mobile, Jest + Supertest suite, Vitest + RTL suite, Vite production build, and CI pipeline configuration.
