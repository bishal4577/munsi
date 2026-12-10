# Munsi Phase 2 — API Security

## 1. Input Validation & SQL Injection Prevention
- Zod schemas validate request bodies, query parameters (`reportQuerySchema`), and UUID route parameters (`uuidParamSchema`) via `validate(...)`.
- All database queries use parameterized placeholders (`$1, $2, ...`); no untrusted string concatenation is used in SQL.

## 2. Rate Limiting (`backend/src/middlewares/rateLimit.js`)
- `/api/v1/auth`: 60 requests / 15 minutes per IP.
- `/api/v1/reports`: 30 requests / 10 minutes per IP (`report.routes.js`).
- `/api/v1` global: 300 requests / 15 minutes per IP.
- Exceeding limits returns `429 RATE_LIMITED` and emits a `RATE_LIMIT_ABUSE` signal to `detectionService`.

## 3. HTTP Security Headers (`backend/src/app.js`)
- `helmet()` configured with:
  - `Content-Security-Policy`: `default-src 'none'; frame-ancestors 'none'; base-uri 'none'`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: no-referrer`
  - `Strict-Transport-Security`: enabled in `staging` and `production` (`max-age=31536000; includeSubDomains`)
- JSON request body size capped at `1mb`.

## 4. Export Security (`backend/src/utils/export.js`)
- `escapeCsvCell` neutralizes spreadsheet formula injection by prefixing cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`), and properly quotes cells containing `,`, `"`, or newlines.
