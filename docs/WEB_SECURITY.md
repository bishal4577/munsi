# Munsi Phase 2 — Web Application Security

## 1. Authentication & Token Storage
- Web client (`frontend/web/src/services/api/httpClient.js`) uses `withCredentials: true` so `munsi_access_token` and `munsi_refresh_token` remain in `HttpOnly` cookies inaccessible to JavaScript.
- `localStorage` is used exclusively for UI theme preference (`munsi-theme` in `ThemeContext.jsx`); zero authentication tokens or financial records are stored in `localStorage`.
- CSRF protection attaches `X-CSRF-Token` from the `munsi_csrf_token` cookie on `POST`, `PUT`, `PATCH`, and `DELETE` requests.
- `timeout: 15000` prevents hung requests.

## 2. XSS & Clickjacking Prevention
- Source scan confirmed zero usage of `dangerouslySetInnerHTML` or `innerHTML` across `frontend/web/src`.
- `frontend/web/vercel.json` sets response headers on all routes:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`

## 3. MFA Login Compatibility
- `frontend/web/src/views/auth/LoginView.jsx` handles `403 MFA_REQUIRED` by prompting for the 6-digit authenticator code or recovery code without leaking account state.
