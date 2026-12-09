const request = require('supertest');

jest.mock('../config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
  query: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
  withTransaction: jest.fn(),
}));

const app = require('../app');

describe('GET /api/v1/health', () => {
  it('returns 200 OK with service status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('munsi-backend');
    expect(response.body.timestamp).toBeDefined();
  });

  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/api/v1/nonexistent');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });
});
