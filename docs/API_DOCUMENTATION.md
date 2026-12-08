# Munsi — REST API Documentation

Base URL: `/api/v1`

---

## Health Check

- **GET `/api/v1/health`** — Public endpoint returning `{ status, service, database, timestamp }`.

---

## Authentication (`/api/v1/auth`)

Munsi supports two authentication transports:

1. **Web (Browser)**: `HttpOnly` cookies (`munsi_access_token`, `munsi_refresh_token`) plus a readable `munsi_csrf_token` cookie. State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must include the `X-CSRF-Token` header matching `munsi_csrf_token`.
2. **Mobile (React Native / Expo)**: `Authorization: Bearer <accessToken>` header and `{ refreshToken }` in the request body on `/refresh` and `/logout`.

| Method | Path                           | Auth      | Description                                                                        |
| ------ | ------------------------------ | --------- | ---------------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/register`        | Public    | Register user, create default settings/account/categories, send verification email |
| `POST` | `/api/v1/auth/login`           | Public    | Authenticate user and issue access + refresh tokens                                |
| `POST` | `/api/v1/auth/refresh`         | Public    | Rotate refresh token and issue new access + refresh tokens                         |
| `POST` | `/api/v1/auth/logout`          | Public    | Revoke refresh token and clear auth cookies                                        |
| `POST` | `/api/v1/auth/verify-email`    | Public    | Verify user email using single-use token                                           |
| `POST` | `/api/v1/auth/forgot-password` | Public    | Send password reset email (always returns 200)                                     |
| `POST` | `/api/v1/auth/reset-password`  | Public    | Reset password using single-use reset token and revoke active sessions             |
| `GET`  | `/api/v1/auth/me`              | Protected | Return authenticated user profile and settings                                     |
| `PUT`  | `/api/v1/auth/profile`         | Protected | Update authenticated user's `fullName`                                             |
| `PUT`  | `/api/v1/auth/change-password` | Protected | Verify current password, update hash, revoke active sessions, clear cookies        |

---

## Financial Modules (All Protected)

### Dashboard (`/api/v1/dashboard`)

- `GET /api/v1/dashboard/summary` — Authoritative financial position (`availableBalance`, `netFinancialPosition`, `outstandingLent`, `outstandingBorrowed`, `totalIncome`, `totalExpenses`), today/week/month/year spending summaries, recent transactions, top categories, and pending/overdue/upcoming repayments. Supports `?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`.
- `GET /api/v1/dashboard/analytics` — Monthly Income vs Expenses series (`?months=6`) and category-wise expense breakdown.

### Expenses (`/api/v1/expenses`)

- `GET /api/v1/expenses` — Paginated list with `?search=&categoryId=&paymentMethod=&startDate=&endDate=&minAmount=&maxAmount=&sortBy=date|amount&sortOrder=asc|desc&page=1&limit=20`.
- `POST /api/v1/expenses` — Create expense (`amount`, `categoryId`, `transactionDate`, `paymentMethod`, `description`, `notes`, `receiptUrl`).
- `GET /api/v1/expenses/:id` — Get single expense.
- `PUT /api/v1/expenses/:id` — Update expense.
- `DELETE /api/v1/expenses/:id` — Delete expense.

### Income (`/api/v1/income`)

- `GET /api/v1/income` — Paginated list with `?source=&categoryId=&startDate=&endDate=&page=1&limit=20`.
- `POST /api/v1/income` — Create income (`amount`, `source`, `categoryId`, `transactionDate`, `paymentMethod`, `description`, `notes`).
- `PUT /api/v1/income/:id` — Update income.
- `DELETE /api/v1/income/:id` — Delete income.

### Lending (`/api/v1/lending`)

- `GET /api/v1/lending` — List lending records (`?status=pending|partially_paid|paid|overdue&search=`).
- `POST /api/v1/lending` — Record money lent (creates `lending_records` + `transactions` `type='lending'` atomically).
- `GET /api/v1/lending/:id` — Get lending record and its repayment history.
- `POST /api/v1/lending/:id/repayments` — Record partial or full repayment (`amount`, `repaymentDate`, `paymentMethod`, `notes`, optional `idempotencyKey` or `X-Idempotency-Key` header). Rejects over-repayments (`400`) and duplicate idempotency keys (`409`).

### Borrowing (`/api/v1/borrowing`)

- `GET /api/v1/borrowing` — List borrowing records (`?status=&search=`).
- `POST /api/v1/borrowing` — Record money borrowed (creates `borrowing_records` + `transactions` `type='borrowing'` atomically).
- `GET /api/v1/borrowing/:id` — Get borrowing record and its repayment history.
- `POST /api/v1/borrowing/:id/repayments` — Record partial or full repayment (`amount`, `repaymentDate`, `paymentMethod`, `notes`, optional `idempotencyKey` or `X-Idempotency-Key` header).

### Unified Transactions (`/api/v1/transactions`)

- `GET /api/v1/transactions` — Unified ledger across all 6 transaction types with search, type/category/date filters, sorting, and pagination.
- `GET /api/v1/transactions/:id` — Get transaction details.

### Categories (`/api/v1/categories`)

- `GET /api/v1/categories` — List user categories (`?type=income|expense&includeArchived=true|false`).
- `POST /api/v1/categories` — Create custom category (`name`, `type`, `icon`, `color`).
- `PUT /api/v1/categories/:id` — Update category or archive/unarchive (`isArchived`).
- `DELETE /api/v1/categories/:id` — Deletes if unreferenced, or soft-archives (`is_archived = TRUE`) if referenced by existing transactions.

### Reports (`/api/v1/reports`)

- `GET /api/v1/reports/expenses?startDate=&endDate=&format=json|csv|pdf`
- `GET /api/v1/reports/income?startDate=&endDate=&format=json|csv|pdf`
- `GET /api/v1/reports/financial-summary?startDate=&endDate=&format=json|csv|pdf`

### Settings & Notifications

- `GET /api/v1/settings` / `PUT /api/v1/settings` — Theme, currency, date format, notification flags, and primary account `openingBalance`.
- `GET /api/v1/notifications` (`?unreadOnly=true`), `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`.
