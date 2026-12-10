const env = require('../config/env');
const detectionService = require('../security/detection/detection.service');

/**
 * Lightweight in-memory fixed-window rate limiter middleware.
 * Automatically bypassed during automated Jest/Supertest runs (`env.isTest`).
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 300, code = 'RATE_LIMITED' } = {}) {
  const hits = new Map();

  // Periodically prune expired entries so memory stays bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) {
        hits.delete(key);
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return (req, res, next) => {
    if (env.isTest) {
      return next();
    }

    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(clientIp);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(clientIp, entry);
    }

    entry.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (entry.count > max) {
      detectionService
        .processSecuritySignal({
          ruleKey: 'RATE_LIMIT_ABUSE',
          userId: req.user?.id || null,
          ipAddress: clientIp,
          userAgent: req.get?.('user-agent') || null,
          resourceType: req.baseUrl || req.path || null,
          outcome: 'blocked',
        })
        .catch(() => {});

      return res.status(429).json({
        success: false,
        code,
        message: 'Too many requests. Please try again later.',
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
