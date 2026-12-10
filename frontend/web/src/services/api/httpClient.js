import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let inMemoryCsrfToken = null;

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

/**
 * Shared Axios HTTP Client for Munsi Web.
 * - Sends HttpOnly cookies (`withCredentials: true`).
 * - Automatically attaches `X-CSRF-Token` from `munsi_csrf_token` cookie (same-origin)
 *   or from the `X-CSRF-Token` response header stored in memory (cross-origin Vercel -> Render).
 * - Retries 401 responses once via `/auth/refresh`.
 */
const httpClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

httpClient.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const csrfToken = getCookie('munsi_csrf_token') || inMemoryCsrfToken;
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

let refreshPromise = null;

httpClient.interceptors.response.use(
  (response) => {
    const headerToken = response.headers?.['x-csrf-token'];
    if (headerToken) {
      inMemoryCsrfToken = headerToken;
    }
    const url = response.config?.url || '';
    if (url.includes('/auth/logout') || url.includes('/auth/change-password')) {
      inMemoryCsrfToken = null;
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const isAuthRefresh = originalRequest?.url?.includes('/auth/refresh');
    const isAuthLogin = originalRequest?.url?.includes('/auth/login');

    if (status === 401 && !originalRequest._retry && !isAuthRefresh && !isAuthLogin) {
      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = httpClient.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        return httpClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

export default httpClient;
