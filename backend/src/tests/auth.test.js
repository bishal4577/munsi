const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../app');
const authRepository = require('../repositories/auth.repository');
const emailService = require('../services/email.service');

jest.mock('../config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
  query: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
  withTransaction: jest.fn(),
}));

jest.mock('../repositories/auth.repository');
jest.mock('../services/email.service', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue({ delivered: false }),
  sendPasswordResetEmail: jest.fn().mockResolvedValue({ delivered: false }),
}));

describe('Auth API (/api/v1/auth)', () => {
  const sampleUser = {
    id: '11111111-1111-4111-8111-111111111111',
    full_name: 'Aarav Sharma',
    email: 'aarav@example.com',
    is_email_verified: false,
    is_active: true,
    theme: 'system',
    currency: 'USD',
    date_format: 'YYYY-MM-DD',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/v1/auth/register', () => {
    it('registers a new user, sets HttpOnly cookies, and returns tokens', async () => {
      authRepository.findUserByEmail.mockResolvedValue(null);
      authRepository.createUserWithDefaults.mockResolvedValue(sampleUser);
      authRepository.createAuthActionToken.mockResolvedValue();
      authRepository.saveRefreshToken.mockResolvedValue();
      authRepository.findUserById.mockResolvedValue(sampleUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('aarav@example.com');
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
      expect(res.headers['set-cookie']).toBeDefined();
      expect(emailService.sendVerificationEmail).toHaveBeenCalledTimes(1);
    });

    it('returns 409 if email is already registered', async () => {
      authRepository.findUserByEmail.mockResolvedValue(sampleUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_EXISTS');
    });

    it('returns 400 validation error for short password or invalid email', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        fullName: 'A',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(res.body.details.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('POST /api/v1/auth/login & GET /api/v1/auth/me', () => {
    it('logs in with valid credentials and accesses /me via Bearer token', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123!', 10);
      authRepository.findUserByEmail.mockResolvedValue({
        ...sampleUser,
        password_hash: passwordHash,
      });
      authRepository.updateLastLogin.mockResolvedValue();
      authRepository.saveRefreshToken.mockResolvedValue();
      authRepository.findUserById.mockResolvedValue(sampleUser);

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'aarav@example.com',
        password: 'StrongPassword123!',
      });

      expect(loginRes.status).toBe(200);
      const { accessToken } = loginRes.body.data;

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.id).toBe(sampleUser.id);
    });

    it('rejects invalid password with 401', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123!', 10);
      authRepository.findUserByEmail.mockResolvedValue({
        ...sampleUser,
        password_hash: passwordHash,
      });

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'aarav@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects unauthenticated /me with 401', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });
  });

  describe('CSRF Protection for Cookie-Authenticated Requests', () => {
    it('blocks state-changing cookie requests without X-CSRF-Token and allows with valid header', async () => {
      const passwordHash = await bcrypt.hash('StrongPassword123!', 10);
      authRepository.findUserByEmail.mockResolvedValue({
        ...sampleUser,
        password_hash: passwordHash,
      });
      authRepository.updateLastLogin.mockResolvedValue();
      authRepository.saveRefreshToken.mockResolvedValue();
      authRepository.findUserById.mockResolvedValue(sampleUser);
      authRepository.updateUserProfile.mockResolvedValue({
        ...sampleUser,
        full_name: 'Aarav Updated',
      });

      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: 'aarav@example.com',
        password: 'StrongPassword123!',
      });

      const cookies = loginRes.headers['set-cookie'];
      const csrfCookie = cookies.find((c) => c.startsWith('munsi_csrf_token='));
      const csrfValue = csrfCookie.split(';')[0].split('=')[1];

      // Missing X-CSRF-Token -> 403 CSRF_INVALID
      const blockedRes = await request(app)
        .put('/api/v1/auth/profile')
        .set('Cookie', cookies)
        .send({ fullName: 'Aarav Updated' });

      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.code).toBe('CSRF_INVALID');

      // With matching X-CSRF-Token -> 200 OK
      const allowedRes = await request(app)
        .put('/api/v1/auth/profile')
        .set('Cookie', cookies)
        .set('X-CSRF-Token', csrfValue)
        .send({ fullName: 'Aarav Updated' });

      expect(allowedRes.status).toBe(200);

      // Mobile Bearer request with stale cookies -> 200 OK without X-CSRF-Token
      const mobileBearerRes = await request(app)
        .put('/api/v1/auth/profile')
        .set('Cookie', cookies)
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`)
        .send({ fullName: 'Aarav Mobile' });

      expect(mobileBearerRes.status).toBe(200);

      // Login with stale cookies -> 200 OK without X-CSRF-Token
      const reloginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('Cookie', cookies)
        .send({ email: 'aarav@example.com', password: 'StrongPassword123!' });

      expect(reloginRes.status).toBe(200);
    });
  });

  describe('POST /api/v1/auth/refresh & /logout', () => {
    it('rotates refresh token and revokes old one', async () => {
      authRepository.findValidRefreshToken.mockResolvedValue({
        id: 'tok-1',
        user_id: sampleUser.id,
        expires_at: new Date(Date.now() + 60000).toISOString(),
        revoked_at: null,
      });
      authRepository.findUserById.mockResolvedValue(sampleUser);
      authRepository.revokeRefreshToken.mockResolvedValue();
      authRepository.saveRefreshToken.mockResolvedValue();

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'raw-refresh-token-123' });

      expect(res.status).toBe(200);
      expect(authRepository.revokeRefreshToken).toHaveBeenCalledTimes(1);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
    });

    it('logs out and revokes refresh token', async () => {
      authRepository.revokeRefreshToken.mockResolvedValue();

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .send({ refreshToken: 'raw-refresh-token-123' });

      expect(res.status).toBe(200);
      expect(authRepository.revokeRefreshToken).toHaveBeenCalledTimes(1);
    });
  });

  describe('Password Reset & Change Password', () => {
    it('resets password with valid token', async () => {
      authRepository.findValidAuthActionToken.mockResolvedValue({
        id: 'act-1',
        user_id: sampleUser.id,
        expires_at: new Date(Date.now() + 60000).toISOString(),
        used_at: null,
      });
      authRepository.updatePasswordHash.mockResolvedValue();
      authRepository.markAuthActionTokenUsed.mockResolvedValue();
      authRepository.revokeAllUserRefreshTokens.mockResolvedValue();

      const res = await request(app).post('/api/v1/auth/reset-password').send({
        token: 'valid-reset-token-123456',
        newPassword: 'NewStrongPassword123!',
      });

      expect(res.status).toBe(200);
      expect(authRepository.updatePasswordHash).toHaveBeenCalledTimes(1);
      expect(authRepository.revokeAllUserRefreshTokens).toHaveBeenCalledWith(sampleUser.id);
    });
  });
});
