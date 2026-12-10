# Munsi Phase 2 — Mobile Application Security

## 1. Secure Token Storage
- `frontend/mobile/src/services/secureStorage.js` stores `accessToken` and `refreshToken` exclusively in `expo-secure-store` (iOS Keychain / Android Keystore), never in plain `AsyncStorage`.
- Failed token refresh clears stored tokens immediately (`secureStorage.clearTokens()`).

## 2. Transport & Endpoint Security (`frontend/mobile/src/services/apiClient.js`)
- Configured with `timeout: 15000`.
- Non-development builds (`globalThis.__DEV__ === false`) enforce `https://` on `EXPO_PUBLIC_API_BASE_URL` at startup, preventing accidental plaintext HTTP traffic in preview or production APKs/IPAs.

## 3. MFA Login Compatibility
- `frontend/mobile/src/screens/LoginScreen.js` handles `403 MFA_REQUIRED` responses by revealing an authenticator/recovery code field.
- No sensitive secrets are placed in `EXPO_PUBLIC_*` environment variables.
