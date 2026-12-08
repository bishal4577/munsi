# Munsi — REST API Documentation

Base URL: `/api/v1`

---

## Health Check

- **GET `/api/v1/health`**
  - Public endpoint returning `{ status, service, database, timestamp }`.

---

## Authentication (`/api/v1/auth`)

Munsi supports two authentication transports:

1. **Web (Browser)**: `HttpOnly` cookies (`munsi_access_token`, `munsi_refresh_token`) plus a readable `munsi_csrf_token` cookie. State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must include the `X-CSRF-Token` header matching `munsi_csrf_token`.
2. **Mobile (React Native / Expo)**: `Authorization: Bearer <accessToken>` header and `{ refreshToken }` in the request body on `/refresh` and `/logout`.

### Endpoints

| Method | Path                           | Auth      | Description                                                                        |
| ------ | ------------------------------ | --------- | ---------------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/register`        | Public    | Register user, create default settings/account/categories, send verification email |
| `POST` | `/api/v1/auth/login`           | Public    | Authenticate user and issue access + refresh tokens                                |
| `POST` | `/api/v1/auth/refresh`         | Public    | Rotate refresh token and issue new access + refresh tokens                         |
| `POST` | `/api/v1/auth/logout`          | Public    | Revoke refresh token and clear auth cookies                                        |
| `POST` | `/api/v1/auth/verify-email`    | Public    | Verify user email using single-use token                                           |
| `POST` | `/api/v1/auth/forgot-password` | Public    | Send password reset email (always returns 200 to prevent email enumeration)        |
| `POST` | `/api/v1/auth/reset-password`  | Public    | Reset password using single-use reset token and revoke active sessions             |
| `GET`  | `/api/v1/auth/me`              | Protected | Return authenticated user profile and settings                                     |
| `PUT`  | `/api/v1/auth/profile`         | Protected | Update authenticated user's `fullName`                                             |
| `PUT`  | `/api/v1/auth/change-password` | Protected | Verify current password, update hash, revoke active sessions, clear cookies        |
