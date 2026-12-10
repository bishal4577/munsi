const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../config/db', () => ({
  query: jest.fn().mockResolvedValue({ rows: [{ ok: 1 }] }),
  withTransaction: jest.fn(),
  pool: { query: jest.fn() },
  closePool: jest.fn(),
}));
jest.mock('../repositories/auth.repository');
jest.mock('../repositories/account.repository');
jest.mock('../repositories/transaction.repository');
jest.mock('../repositories/lending.repository');
jest.mock('../repositories/settings.repository');
jest.mock('../security/audit/audit.repository');
jest.mock('../security/alerts/alert.repository');
jest.mock('../security/incidents/incident.repository');

const app = require('../app');
const env = require('../config/env');
const { escapeCsvCell } = require('../utils/export');
const { generateTotpSecret, computeTotpCode, verifyTotpCode } = require('../utils/totp');
const { hashToken } = require('../utils/crypto');
const authRepository = require('../repositories/auth.repository');
const transactionRepository = require('../repositories/transaction.repository');
const lendingRepository = require('../repositories/lending.repository');
const settingsRepository = require('../repositories/settings.repository');
const auditRepository = require('../security/audit/audit.repository');
const alertRepository = require('../security/alerts/alert.repository');
const incidentRepository = require('../security/incidents/incident.repository');
const detectionService = require('../security/detection/detection.service');

describe('Phase 2 Security Controls & Threat Detection', () => {
  const userAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const userBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const recordId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const familyId = '11111111-1111-4111-8111-111111111111';

  const validTokenA = jwt.sign(
    { email: 'usera@munsi.local', fid: familyId },
    env.jwt.accessSecret,
    {
      algorithm: env.jwt.algorithm,
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
      subject: userAId,
      expiresIn: '15m',
    }
  );

  beforeEach(() => {
    jest.clearAllMocks();
    detectionService.resetDetectionState();
    auditRepository.insertAuditLog.mockResolvedValue({ id: 'audit-1' });
    alertRepository.findRecentOpenAlert.mockResolvedValue(null);
    alertRepository.createAlert.mockResolvedValue({ id: 'alert-1' });
  });

  describe('JWT & HTTP Header Hardening', () => {
    it('rejects unsigned alg:none JWTs', async () => {
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({
          sub: userAId,
          iss: env.jwt.issuer,
          aud: env.jwt.audience,
          exp: Math.floor(Date.now() / 1000) + 600,
        })
      ).toString('base64url');
      const forgedToken = `${header}.${payload}.`;

      const res = await request(app)
        .get('/api/v1/expenses')
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_TOKEN');
    });

    it('rejects JWTs with wrong issuer or audience', async () => {
      const wrongIssuerToken = jwt.sign({ email: 'usera@munsi.local' }, env.jwt.accessSecret, {
        algorithm: 'HS256',
        issuer: 'evil-issuer',
        audience: env.jwt.audience,
        subject: userAId,
        expiresIn: '15m',
      });

      const res = await request(app)
        .get('/api/v1/expenses')
        .set('Authorization', `Bearer ${wrongIssuerToken}`);

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_TOKEN');
    });

    it('sets strict Helmet security headers on API responses', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.headers['x-frame-options']).toBe('DENY');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    });
  });

  describe('Input Validation, SQLi & CSV Injection Protection', () => {
    it('rejects malformed UUID route parameters with 400 before hitting repositories', async () => {
      const res = await request(app)
        .get('/api/v1/expenses/not-a-uuid-or-sqli')
        .set('Authorization', `Bearer ${validTokenA}`);

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
      expect(transactionRepository.findById).not.toHaveBeenCalled();
    });

    it('rejects harmless SQLi probe in UUID parameter safely', async () => {
      const res = await request(app)
        .get("/api/v1/lending/' OR '1'='1")
        .set('Authorization', `Bearer ${validTokenA}`);

      expect(res.status).toBe(400);
      expect(lendingRepository.findById).not.toHaveBeenCalled();
    });

    it('neutralizes CSV formula injection payloads', () => {
      expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
      expect(escapeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
      expect(escapeCsvCell('-1+1')).toBe("'-1+1");
      expect(escapeCsvCell('@SUM(1,1)')).toBe('"\'@SUM(1,1)"');
      expect(escapeCsvCell('Groceries')).toBe('Groceries');
    });
  });

  describe('Authorization & Cross-User IDOR Isolation', () => {
    it('blocks User A from accessing User B expense or lending record', async () => {
      transactionRepository.findById.mockResolvedValue(null);
      lendingRepository.findById.mockResolvedValue(null);

      const expRes = await request(app)
        .get(`/api/v1/expenses/${recordId}`)
        .set('Authorization', `Bearer ${validTokenA}`);
      expect(expRes.status).toBe(404);
      expect(transactionRepository.findById).toHaveBeenCalledWith(userAId, recordId, 'expense');

      const lendRes = await request(app)
        .get(`/api/v1/lending/${recordId}`)
        .set('Authorization', `Bearer ${validTokenA}`);
      expect(lendRes.status).toBe(404);
      expect(lendingRepository.findById).toHaveBeenCalledWith(userAId, recordId);
    });

    it('scopes settings updates strictly to req.user.id even if another userId is sent in body', async () => {
      settingsRepository.updateSettings.mockResolvedValue({
        user_id: userAId,
        theme: 'dark',
        currency: 'USD',
      });

      const res = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${validTokenA}`)
        .send({ userId: userBId, theme: 'dark' });

      expect(res.status).toBe(200);
      expect(settingsRepository.updateSettings).toHaveBeenCalledWith(
        userAId,
        expect.objectContaining({ theme: 'dark' })
      );
    });
  });

  describe('Refresh Token Reuse Detection & Session Revocation', () => {
    it('revokes entire token family and raises critical alert when a revoked refresh token is replayed', async () => {
      const replayedToken = 'replayed-refresh-token-value';
      const tokenHash = hashToken(replayedToken);

      authRepository.findValidRefreshToken.mockResolvedValue({
        id: 'rt-old',
        user_id: userAId,
        family_id: familyId,
        token_hash: tokenHash,
        revoked_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 60_000).toISOString(),
      });
      authRepository.revokeRefreshTokenFamily.mockResolvedValue(2);

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: replayedToken });

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('REFRESH_TOKEN_REUSED');
      expect(authRepository.revokeRefreshTokenFamily).toHaveBeenCalledWith(familyId);
      expect(alertRepository.createAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: userAId,
          ruleId: 'REFRESH_TOKEN_REUSE',
          severity: 'critical',
        })
      );
    });

    it('lists active sessions and allows revoking a specific session owned by user', async () => {
      authRepository.listActiveSessions.mockResolvedValue([
        {
          id: 'session-1',
          family_id: familyId,
          ip_address: '127.0.0.1',
          user_agent: 'Jest',
          created_at: new Date().toISOString(),
          last_used_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 86_400_000).toISOString(),
        },
      ]);
      authRepository.revokeSessionById.mockResolvedValue({ id: recordId, family_id: familyId });

      const listRes = await request(app)
        .get('/api/v1/auth/sessions')
        .set('Authorization', `Bearer ${validTokenA}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.sessions[0].isCurrent).toBe(true);

      const revokeRes = await request(app)
        .delete(`/api/v1/auth/sessions/${recordId}`)
        .set('Authorization', `Bearer ${validTokenA}`);
      expect(revokeRes.status).toBe(200);
      expect(authRepository.revokeSessionById).toHaveBeenCalledWith(userAId, recordId);
    });
  });

  describe('TOTP Multi-Factor Authentication', () => {
    it('generates valid RFC 6238 TOTP codes and verifies them in constant time', () => {
      const secret = generateTotpSecret();
      const step = Math.floor(Date.now() / 1000 / 30);
      const code = computeTotpCode(secret, step);
      expect(code).toMatch(/^\d{6}$/);
      expect(verifyTotpCode(secret, code)).toBe(true);
      expect(verifyTotpCode(secret, '000000')).toBe(false);
    });
  });

  describe('Detection Engine & Incident Response', () => {
    it('triggers brute-force alert after threshold failed login signals', async () => {
      for (let i = 0; i < 5; i += 1) {
        await detectionService.processSecuritySignal({
          ruleKey: 'AUTH_BRUTE_FORCE',
          userId: userAId,
          ipAddress: '203.0.113.10',
          outcome: 'failed',
        });
      }

      expect(alertRepository.createAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: userAId,
          ruleId: 'AUTH_BRUTE_FORCE',
          severity: 'high',
        })
      );
    });

    it('protects incident endpoints with INCIDENT_ADMIN_KEY and executes containment', async () => {
      const prevKey = process.env.INCIDENT_ADMIN_KEY;
      process.env.INCIDENT_ADMIN_KEY = 'super-strong-incident-admin-key-32chars!';
      try {
        const unauthRes = await request(app).get('/api/v1/security/incidents');
        expect(unauthRes.status).toBe(401);

        authRepository.revokeAllUserRefreshTokens.mockResolvedValue();
        authRepository.setUserActiveStatus.mockResolvedValue({ id: userAId, is_active: false });
        incidentRepository.createIncident.mockResolvedValue({
          id: 'inc-1',
          title: 'Account Containment Executed',
          severity: 'critical',
          status: 'contained',
        });

        const containRes = await request(app)
          .post(`/api/v1/security/incidents/${userAId}/contain`)
          .set('X-Admin-API-Key', process.env.INCIDENT_ADMIN_KEY)
          .send({ reason: 'Confirmed credential stuffing', disableAccount: true });

        expect(containRes.status).toBe(200);
        expect(authRepository.revokeAllUserRefreshTokens).toHaveBeenCalledWith(userAId);
        expect(authRepository.setUserActiveStatus).toHaveBeenCalledWith(userAId, false);
        expect(containRes.body.data.actions).toEqual([
          'revoked_all_refresh_tokens',
          'disabled_user_account',
        ]);
      } finally {
        if (prevKey === undefined) {
          delete process.env.INCIDENT_ADMIN_KEY;
        } else {
          process.env.INCIDENT_ADMIN_KEY = prevKey;
        }
      }
    });
  });
});
