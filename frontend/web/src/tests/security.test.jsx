import { describe, expect, it, vi, beforeEach } from 'vitest';
import httpClient from '../services/api/httpClient';

describe('Web HTTP Client Security', () => {
  beforeEach(() => {
    document.cookie = 'munsi_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  });

  it('enables withCredentials for HttpOnly cookie transport and sets timeout', () => {
    expect(httpClient.defaults.withCredentials).toBe(true);
    expect(httpClient.defaults.timeout).toBe(15000);
  });

  it('attaches X-CSRF-Token header from munsi_csrf_token cookie on state-changing requests', async () => {
    document.cookie = 'munsi_csrf_token=csrf-sample-token-123; path=/;';
    const adapterSpy = vi.fn().mockResolvedValue({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });

    await httpClient.post(
      '/expenses',
      { amount: 10 },
      {
        adapter: adapterSpy,
      }
    );

    expect(adapterSpy).toHaveBeenCalledTimes(1);
    const passedConfig = adapterSpy.mock.calls[0][0];
    expect(passedConfig.headers['X-CSRF-Token']).toBe('csrf-sample-token-123');
  });

  it('captures X-CSRF-Token from response headers for cross-origin requests when document.cookie is empty', async () => {
    const adapterSpy = vi
      .fn()
      .mockResolvedValueOnce({
        data: { success: true, data: { user: { id: 'u1' } } },
        status: 200,
        statusText: 'OK',
        headers: { 'x-csrf-token': 'cross-origin-csrf-456' },
        config: { url: '/auth/me' },
      })
      .mockResolvedValueOnce({
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: { url: '/auth/change-password' },
      });

    await httpClient.get('/auth/me', { adapter: adapterSpy });
    await httpClient.put(
      '/auth/change-password',
      { currentPassword: 'old', newPassword: 'newpassword123' },
      { adapter: adapterSpy }
    );

    const putConfig = adapterSpy.mock.calls[1][0];
    expect(putConfig.headers['X-CSRF-Token']).toBe('cross-origin-csrf-456');
  });

  it('never attaches Authorization Bearer from localStorage', async () => {
    localStorage.setItem('accessToken', 'should-not-be-used');
    const adapterSpy = vi.fn().mockResolvedValue({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });

    await httpClient.get('/auth/me', { adapter: adapterSpy });
    const passedConfig = adapterSpy.mock.calls[0][0];
    expect(passedConfig.headers.Authorization).toBeUndefined();
    localStorage.removeItem('accessToken');
  });
});
