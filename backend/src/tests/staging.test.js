const request = require('supertest');
const bcrypt = require('bcryptjs');

describe('Staging Environment & Cross-Origin Security', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    jest.resetModules();
  });

  it('rejects missing or placeholder secrets when NODE_ENV=staging', () => {
    jest.resetModules();
    process.env.NODE_ENV = 'staging';
    process.env.JWT_ACCESS_SECRET = 'dev_only_access_secret_change_in_prod';
    process.env.JWT_REFRESH_SECRET = 'valid_staging_refresh_secret_64chars';
    process.env.COOKIE_SECRET = 'valid_staging_cookie_secret_64chars';
    process.env.CSRF_SECRET = 'valid_staging_csrf_secret_64chars';

    expect(() => require('../config/env')).toThrow(/Placeholder secret is not allowed in staging/);
  });

  it('sets SameSite=None and Secure cookies when NODE_ENV=staging', async () => {
    jest.resetModules();
    process.env.NODE_ENV = 'staging';
    process.env.JWT_ACCESS_SECRET = 'staging_access_secret_value_1234567890';
    process.env.JWT_REFRESH_SECRET = 'staging_refresh_secret_value_1234567890';
    process.env.COOKIE_SECRET = 'staging_cookie_secret_value_1234567890';
    process.env.CSRF_SECRET = 'staging_csrf_secret_value_1234567890';

    jest.doMock('../config/db', () => ({
      pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
      query: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
      withTransaction: jest.fn(),
    }));
    jest.doMock('../repositories/auth.repository', () => ({
      findUserByEmail: jest.fn().mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
        full_name: 'Staging QA',
        email: 'staging.tester@munsi.example',
        password_hash: bcrypt.hashSync('StagingTest#2026!', 8),
        is_active: true,
      }),
      updateLastLogin: jest.fn().mockResolvedValue(),
      saveRefreshToken: jest.fn().mockResolvedValue(),
      findUserById: jest.fn().mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
        full_name: 'Staging QA',
        email: 'staging.tester@munsi.example',
      }),
    }));

    const stagingApp = require('../app');
    const res = await request(stagingApp)
      .post('/api/v1/auth/login')
      .send({ email: 'staging.tester@munsi.example', password: 'StagingTest#2026!' });

    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'] || [];
    const accessCookie = cookies.find((c) => c.startsWith('munsi_access_token='));
    expect(accessCookie).toContain('HttpOnly');
    expect(accessCookie).toContain('Secure');
    expect(accessCookie).toContain('SameSite=None');
  });

  it('returns 503 degraded on /api/v1/health when database is unreachable', async () => {
    jest.resetModules();
    jest.doMock('../config/db', () => ({
      pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
      query: jest.fn().mockRejectedValue(new Error('Connection refused')),
      withTransaction: jest.fn(),
    }));

    const degradedApp = require('../app');
    const res = await request(degradedApp).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database).toBe('unavailable');
  });

  it('allows scoped Vercel preview wildcard origins and blocks untrusted origins', async () => {
    jest.resetModules();
    process.env.NODE_ENV = 'staging';
    process.env.JWT_ACCESS_SECRET = 'staging_access_secret_value_1234567890';
    process.env.JWT_REFRESH_SECRET = 'staging_refresh_secret_value_1234567890';
    process.env.COOKIE_SECRET = 'staging_cookie_secret_value_1234567890';
    process.env.CSRF_SECRET = 'staging_csrf_secret_value_1234567890';
    process.env.CORS_ORIGINS =
      'https://munsi-git-staging-munsi1.vercel.app,https://munsi-*-munsi1.vercel.app';

    jest.doMock('../config/db', () => ({
      pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
      query: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
      withTransaction: jest.fn(),
    }));

    const corsApp = require('../app');

    const allowedPreview = await request(corsApp)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://munsi-h9h7ycgla-munsi1.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    expect(allowedPreview.headers['access-control-allow-origin']).toBe(
      'https://munsi-h9h7ycgla-munsi1.vercel.app'
    );

    const blockedOrigin = await request(corsApp)
      .options('/api/v1/auth/login')
      .set('Origin', 'https://evil-site.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    expect(blockedOrigin.headers['access-control-allow-origin']).toBeUndefined();
  });
});
