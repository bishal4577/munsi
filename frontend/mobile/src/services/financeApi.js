import apiClient from './apiClient';

export const mobileApi = {
  // Auth
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data.data),
  register: (payload) => apiClient.post('/auth/register', payload).then((r) => r.data.data),
  logout: (refreshToken) => apiClient.post('/auth/logout', { refreshToken }).then((r) => r.data),
  me: () => apiClient.get('/auth/me').then((r) => r.data.data.user),
  updateProfile: (payload) => apiClient.put('/auth/profile', payload).then((r) => r.data.data.user),

  // Dashboard
  getDashboardSummary: (params) =>
    apiClient.get('/dashboard/summary', { params }).then((r) => r.data.data),

  // Expenses & Income
  listExpenses: (params) => apiClient.get('/expenses', { params }).then((r) => r.data.data),
  createExpense: (payload) => apiClient.post('/expenses', payload).then((r) => r.data.data.expense),
  deleteExpense: (id) => apiClient.delete(`/expenses/${id}`).then((r) => r.data),

  listIncome: (params) => apiClient.get('/income', { params }).then((r) => r.data.data),
  createIncome: (payload) => apiClient.post('/income', payload).then((r) => r.data.data.income),
  deleteIncome: (id) => apiClient.delete(`/income/${id}`).then((r) => r.data),

  // Lending & Borrowing
  listLending: (params) => apiClient.get('/lending', { params }).then((r) => r.data.data),
  createLending: (payload) => apiClient.post('/lending', payload).then((r) => r.data.data.record),
  addLendingRepayment: (id, payload, idempotencyKey) =>
    apiClient
      .post(`/lending/${id}/repayments`, payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
      .then((r) => r.data.data),

  listBorrowing: (params) => apiClient.get('/borrowing', { params }).then((r) => r.data.data),
  createBorrowing: (payload) =>
    apiClient.post('/borrowing', payload).then((r) => r.data.data.record),
  addBorrowingRepayment: (id, payload, idempotencyKey) =>
    apiClient
      .post(`/borrowing/${id}/repayments`, payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
      .then((r) => r.data.data),

  // Transactions, Categories, Reports, Settings, Notifications
  listTransactions: (params) => apiClient.get('/transactions', { params }).then((r) => r.data.data),
  listCategories: (params) =>
    apiClient.get('/categories', { params }).then((r) => r.data.data.categories),
  getFinancialSummaryReport: () =>
    apiClient.get('/reports/financial-summary').then((r) => r.data.data),
  getExpenseReport: () => apiClient.get('/reports/expenses').then((r) => r.data.data),
  getSettings: () => apiClient.get('/settings').then((r) => r.data.data.settings),
  updateSettings: (payload) =>
    apiClient.put('/settings', payload).then((r) => r.data.data.settings),
  listNotifications: () => apiClient.get('/notifications').then((r) => r.data.data),
  markNotificationRead: (id) =>
    apiClient.patch(`/notifications/${id}/read`).then((r) => r.data.data.notification),
};
