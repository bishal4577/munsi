require('dotenv').config();

/**
 * Centralized environment configuration.
 *
 * Developer Note (Intermediate):
 * Supports four explicit modes: `development`, `staging`, `production`, `test`.
 * Both `staging` and `production` (`isDeployed = true`) enforce fail-fast secret
 * validation so staging never silently falls back to development secrets.
 */
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isStaging = nodeEnv === 'staging';
const isDeployed = isProduction || isStaging;

function requireSecret(name, devFallback) {
  const value = process.env[name];
  const trimmed = value ? value.trim() : '';

  if (trimmed.length > 0) {
    if (isDeployed && (trimmed.startsWith('dev_only_') || trimmed.startsWith('replace_with_'))) {
      throw new Error(`Placeholder secret is not allowed in ${nodeEnv} for ${name}`);
    }
    return trimmed;
  }

  if (isDeployed) {
    throw new Error(`Missing required environment variable in ${nodeEnv}: ${name}`);
  }
  return devFallback;
}

const env = {
  nodeEnv,
  isProduction,
  isStaging,
  isDeployed,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,

  db: {
    connectionString: process.env.DATABASE_URL || null,
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'munsi_dev',
    user: process.env.DB_USER || 'munsi_user',
    password: process.env.DB_PASSWORD || 'munsi_password',
    poolMin: Number(process.env.DB_POOL_MIN) || 2,
    poolMax: Number(process.env.DB_POOL_MAX) || 10,
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
  },

  jwt: {
    accessSecret: requireSecret('JWT_ACCESS_SECRET', 'dev_only_access_secret_change_in_prod'),
    refreshSecret: requireSecret('JWT_REFRESH_SECRET', 'dev_only_refresh_secret_change_in_prod'),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: process.env.JWT_ISSUER || 'munsi-api',
    audience: process.env.JWT_AUDIENCE || 'munsi-clients',
    algorithm: 'HS256',
  },

  security: {
    cookieSecret: requireSecret('COOKIE_SECRET', 'dev_only_cookie_secret_change_in_prod'),
    csrfSecret: requireSecret('CSRF_SECRET', 'dev_only_csrf_secret_change_in_prod'),
    corsOrigins: process.env.CORS_ORIGINS
      ? process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim())
      : ['http://localhost:5173', 'http://localhost:8081'],
  },

  email: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'noreply@munsi.app',
  },

  jobs: {
    enableReminderScheduler: process.env.ENABLE_REMINDER_JOB !== 'false',
  },

  webAppUrl: process.env.WEB_APP_URL || 'http://localhost:5173',
};

module.exports = env;
