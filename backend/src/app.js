const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const env = require('./config/env');
const { query } = require('./config/db');
const verifyCsrf = require('./middlewares/csrf');
const { createRateLimiter } = require('./middlewares/rateLimit');
const errorHandler = require('./middlewares/errorHandler');
const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const expenseRoutes = require('./routes/expense.routes');
const incomeRoutes = require('./routes/income.routes');
const lendingRoutes = require('./routes/lending.routes');
const borrowingRoutes = require('./routes/borrowing.routes');
const transactionRoutes = require('./routes/transaction.routes');
const categoryRoutes = require('./routes/category.routes');
const reportRoutes = require('./routes/report.routes');
const settingsRoutes = require('./routes/settings.routes');
const notificationRoutes = require('./routes/notification.routes');
const securityRoutes = require('./routes/security.routes');

const app = express();

// Trust first reverse-proxy hop (Render / Vercel) for accurate req.ip and HTTPS detection
app.set('trust proxy', 1);

/* ============================================================================
 * 1. GLOBAL SECURITY & PARSING MIDDLEWARES
 *    IMPORTANT: Security headers, CORS, body parsers, and cookie parsers MUST
 *    be registered BEFORE any route handlers so every incoming request is
 *    sanitized, parsed, and checked consistently.
 * ========================================================================== */

// Sets secure HTTP response headers (XSS, clickjacking, MIME-sniffing, HSTS, referrer)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: env.isDeployed
      ? { maxAge: 31536000, includeSubDomains: true, preload: false }
      : false,
  })
);

function isOriginAllowed(origin, allowedList) {
  if (!origin) return true;
  return allowedList.some((pattern) => {
    if (pattern === origin) return true;
    if (!pattern.includes('*')) return false;
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
    return new RegExp(`^${escaped}$`, 'i').test(origin);
  });
}

// Allows Web (Vite) and Mobile (Expo) origins with credentials (cookies) enabled
app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, env.security.corsOrigins)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ['X-CSRF-Token'],
  })
);

// Parses JSON and URL-encoded bodies; 1MB limit protects against large-payload DoS
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Parses Cookie headers into `req.cookies` BEFORE CSRF and auth middlewares run
app.use(cookieParser());

// Logs HTTP requests in development/staging/production; silenced during automated tests
if (!env.isTest) {
  app.use(morgan(env.isDeployed ? 'combined' : 'dev'));
}

/* ============================================================================
 * 2. PUBLIC HEALTH-CHECK ROUTE
 *    Registered before rate limiting & CSRF so load balancers can probe freely.
 * ========================================================================== */
app.get('/api/v1/health', async (req, res) => {
  let dbStatus = 'ok';
  try {
    await query('SELECT 1');
  } catch {
    dbStatus = 'unavailable';
  }

  const statusCode = dbStatus === 'ok' ? 200 : 503;
  res.status(statusCode).json({
    status: dbStatus === 'ok' ? 'ok' : 'degraded',
    service: 'munsi-backend',
    environment: env.nodeEnv,
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

/* ============================================================================
 * 3. RATE LIMITING & CSRF PROTECTION
 * ========================================================================== */
app.use('/api/v1/auth', createRateLimiter({ windowMs: 15 * 60 * 1000, max: 60 }));
app.use('/api/v1', createRateLimiter({ windowMs: 15 * 60 * 1000, max: 300 }));
app.use('/api/v1', verifyCsrf);

/* ============================================================================
 * 4. API v1 ROUTING
 *    Mount modular feature routers under /api/v1/<resource>.
 *    Each feature router applies `authenticate` and `validate(...)` before
 *    invoking its controller, keeping auth & validation consistent.
 * ========================================================================== */
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/expenses', expenseRoutes);
app.use('/api/v1/income', incomeRoutes);
app.use('/api/v1/lending', lendingRoutes);
app.use('/api/v1/borrowing', borrowingRoutes);
app.use('/api/v1/transactions', transactionRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/security', securityRoutes);

/* ============================================================================
 * 5. 404 FALLBACK & CENTRALIZED ERROR HANDLER
 *    CRITICAL: Both must be registered AFTER all routes. The 4-argument
 *    `errorHandler(err, req, res, next)` must be the very last middleware.
 * ========================================================================== */
app.use((req, res) => {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;
