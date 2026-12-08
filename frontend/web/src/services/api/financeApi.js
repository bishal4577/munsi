import httpClient from './httpClient';

export const financeApi = {
  // Dashboard
  getDashboardSummary: (params) =>
    httpClient.get('/dashboard/summary', { params }).then((r) => r.data.data),
  getDashboardAnalytics: (params) =>
    httpClient.get('/dashboard/analytics', { params }).then((r) => r.data.data),

  // Expenses
  listExpenses: (params) => httpClient.get('/expenses', { params }).then((r) => r.data.data),
  createExpense: (payload) =>
    httpClient.post('/expenses', payload).then((r) => r.data.data.expense),
  updateExpense: (id, payload) =>
    httpClient.put(`/expenses/${id}`, payload).then((r) => r.data.data.expense),
  deleteExpense: (id) => httpClient.delete(`/expenses/${id}`).then((r) => r.data),

  // Income
  listIncome: (params) => httpClient.get('/income', { params }).then((r) => r.data.data),
  createIncome: (payload) => httpClient.post('/income', payload).then((r) => r.data.data.income),
  updateIncome: (id, payload) =>
    httpClient.put(`/income/${id}`, payload).then((r) => r.data.data.income),
  deleteIncome: (id) => httpClient.delete(`/income/${id}`).then((r) => r.data),

  // Lending
  listLending: (params) => httpClient.get('/lending', { params }).then((r) => r.data.data),
  getLending: (id) => httpClient.get(`/lending/${id}`).then((r) => r.data.data),
  createLending: (payload) => httpClient.post('/lending', payload).then((r) => r.data.data.record),
  addLendingRepayment: (id, payload, idempotencyKey) =>
    httpClient
      .post(`/lending/${id}/repayments`, payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
      .then((r) => r.data.data),

  // Borrowing
  listBorrowing: (params) => httpClient.get('/borrowing', { params }).then((r) => r.data.data),
  getBorrowing: (id) => httpClient.get(`/borrowing/${id}`).then((r) => r.data.data),
  createBorrowing: (payload) =>
    httpClient.post('/borrowing', payload).then((r) => r.data.data.record),
  addBorrowingRepayment: (id, payload, idempotencyKey) =>
    httpClient
      .post(`/borrowing/${id}/repayments`, payload, {
        headers: idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {},
      })
      .then((r) => r.data.data),

  // Unified Transactions
  listTransactions: (params) =>
    httpClient.get('/transactions', { params }).then((r) => r.data.data),

  // Categories
  listCategories: (params) =>
    httpClient.get('/categories', { params }).then((r) => r.data.data.categories),
  createCategory: (payload) =>
    httpClient.post('/categories', payload).then((r) => r.data.data.category),
  updateCategory: (id, payload) =>
    httpClient.put(`/categories/${id}`, payload).then((r) => r.data.data.category),
  deleteCategory: (id) => httpClient.delete(`/categories/${id}`).then((r) => r.data),

  // Reports
  getExpenseReport: (params) =>
    httpClient.get('/reports/expenses', { params }).then((r) => r.data.data),
  getIncomeReport: (params) =>
    httpClient.get('/reports/income', { params }).then((r) => r.data.data),
  getFinancialSummaryReport: (params) =>
    httpClient.get('/reports/financial-summary', { params }).then((r) => r.data.data),
  downloadReportBlob: (endpoint, params) =>
    httpClient.get(`/reports/${endpoint}`, { params, responseType: 'blob' }).then((r) => r.data),

  // Settings & Notifications
  getSettings: () => httpClient.get('/settings').then((r) => r.data.data.settings),
  updateSettings: (payload) =>
    httpClient.put('/settings', payload).then((r) => r.data.data.settings),
  listNotifications: (params) =>
    httpClient.get('/notifications', { params }).then((r) => r.data.data),
  markNotificationRead: (id) =>
    httpClient.patch(`/notifications/${id}/read`).then((r) => r.data.data.notification),
  markAllNotificationsRead: () => httpClient.patch('/notifications/read-all').then((r) => r.data),
};
