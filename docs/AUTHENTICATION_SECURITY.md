# Munsi Phase 2 — Authentication Security

## 1. Password Security
- **Hashing:** `bcryptjs` with `BCRYPT_ROUNDS = 12` (`backend/src/services/auth.service.js`). Plaintext passwords are never stored or logged.
- **Password Reset:** Cryptographically random tokens hashed via SHA-256 (`hashToken`), stored with expiration (`password_reset_tokens`), and invalidated upon use.
- **Password Change:** Revokes all active refresh tokens (`revokeAllUserRefreshTokens`) and clears web auth cookies.

## 2. JWT Hardening (`backend/src/middlewares/auth.js`, `backend/src/config/env.js`)
- Explicit signing algorithm: `HS256` (`env.jwt.algorithm`).
- Explicit `issuer: 'munsi-api'` and `audience: 'munsi-clients'` verified on every request.
- `payload.sub` validated against strict UUID regex (`UUID_REGEX`).
- Unsigned `alg:none` tokens and mismatched issuer/audience tokens are rejected with `401 INVALID_TOKEN`.

## 3. Refresh Token Rotation & Reuse Detection
- Each login creates a new `family_id` in `refresh_tokens`, recording `ip_address` and `user_agent`.
- Refreshing rotates the token inside the same `family_id` and revokes the previous token.
- Replaying an already-revoked refresh token triggers `REFRESH_TOKEN_REUSED` (`401`), revokes the entire `family_id` (`revokeRefreshTokenFamily`), logs a `critical` audit event, and raises a `REFRESH_TOKEN_REUSE` security alert.

## 4. Multi-Factor Authentication (TOTP)
- Implemented in `backend/src/utils/totp.js` using Node `crypto` (`SHA-1`, 6 digits, 30s period, `+/- 1` step clock-skew tolerance, `crypto.timingSafeEqual`).
- Endpoints (`/api/v1/auth/mfa/setup`, `/mfa/enable`, `/mfa/disable`, `/sessions`, `/sessions/:id`):
  - `setup` generates a Base32 secret and `otpauth://` URI.
  - `enable` verifies a live TOTP code and issues 8 single-use recovery codes (stored SHA-256 hashed in `mfa_recovery_codes`).
  - `login` returns `403 MFA_REQUIRED` when MFA is enabled and `mfaCode` is omitted; accepts either a 6-digit TOTP code or a valid recovery code.
- Web (`LoginView.jsx`) and Mobile (`LoginScreen.js`) prompt for the MFA code when `code === 'MFA_REQUIRED'` is returned.

## 5. Active Session Management
- `GET /api/v1/auth/sessions` lists active (non-revoked, non-expired) sessions with `isCurrent` matched against `req.user.sessionFamilyId` (`fid` JWT claim).
- `DELETE /api/v1/auth/sessions/:id` revokes a specific session owned by `req.user.id`.
