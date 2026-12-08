import httpClient from './httpClient';

export const authApi = {
  register: (payload) => httpClient.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => httpClient.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => httpClient.post('/auth/logout').then((r) => r.data),
  me: () => httpClient.get('/auth/me').then((r) => r.data.data.user),
  updateProfile: (payload) =>
    httpClient.put('/auth/profile', payload).then((r) => r.data.data.user),
  changePassword: (payload) => httpClient.put('/auth/change-password', payload).then((r) => r.data),
  forgotPassword: (payload) =>
    httpClient.post('/auth/forgot-password', payload).then((r) => r.data),
  resetPassword: (payload) => httpClient.post('/auth/reset-password', payload).then((r) => r.data),
  verifyEmail: (payload) => httpClient.post('/auth/verify-email', payload).then((r) => r.data),
};
