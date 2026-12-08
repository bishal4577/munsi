# Munsi — PostgreSQL Database Schema

## Design Principles

1. **UUID Primary Keys**: All tables use `UUID` primary keys generated via `gen_random_uuid()` (built-in PostgreSQL 13+ `pgcrypto` / core function).
2. **Decimal-Safe Monetary Columns**: All currency amounts use `NUMERIC(14, 2)`—never `FLOAT` or `REAL`.
3. **User-Level Data Isolation**: Every user-owned table includes `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE` and is indexed by `user_id`.
4. **Timestamps**: All core tables include `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()` and `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
5. **No Double Counting**: The `transactions` table records `type` (`income`, `expense`, `lending`, `borrowing`, `lending_repayment`, `borrowing_repayment`) and an optional `reference_id` pointing to the underlying lending/borrowing/repayment record, ensuring dashboards and unified ledgers never count the same cash movement twice.

---

## Core Tables

| Table                  | Purpose                                                                     | Key Foreign Keys                                  |
| ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| `users`                | Registered user accounts, password hash, email verification state           | —                                                 |
| `user_settings`        | Theme (`light`/`dark`/`system`), currency, date format, notification flags  | `user_id -> users(id)` (unique)                   |
| `accounts`             | User cash/wallet scope with `opening_balance` and `currency`                | `user_id -> users(id)`                            |
| `categories`           | Income & expense categories with icon, color, `is_default`, `is_archived`   | `user_id -> users(id)`                            |
| `contacts`             | Borrowers and lenders (name, phone, email, notes)                           | `user_id -> users(id)`                            |
| `transactions`         | Unified financial ledger across all 6 transaction types                     | `user_id`, `account_id`, `category_id` (nullable) |
| `lending_records`      | Money lent to contacts, due date, original & remaining amount, status       | `user_id`, `account_id`, `contact_id`             |
| `lending_repayments`   | Individual repayments received against a lending record                     | `user_id`, `lending_record_id`, `account_id`      |
| `borrowing_records`    | Money borrowed from contacts, due date, original & remaining amount, status | `user_id`, `account_id`, `contact_id`             |
| `borrowing_repayments` | Individual repayments made against a borrowing record                       | `user_id`, `borrowing_record_id`, `account_id`    |
| `notifications`        | In-app reminders & alerts with `is_read` status                             | `user_id -> users(id)`                            |
| `refresh_tokens`       | Hashed refresh tokens for rotation & revocation                             | `user_id -> users(id)`                            |
| `auth_action_tokens`   | Hashed single-use tokens for email verification & password reset            | `user_id -> users(id)`                            |

---

## Deletion & Archival Policies

- **Categories**: `transactions.category_id` uses `ON DELETE RESTRICT` so referenced categories cannot be hard-deleted; instead, categories are soft-archived (`is_archived = TRUE`).
- **Contacts**: `lending_records.contact_id` and `borrowing_records.contact_id` use `ON DELETE SET NULL` (or archival) so historical debt records remain intact even if a contact is removed.
- **Lending / Borrowing Records**: Repayments cascade only when the parent record is explicitly deleted inside a compensating transaction.
