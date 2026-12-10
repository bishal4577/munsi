const request = require('supertest');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const app = require('../app');

const accountRepository = require('../repositories/account.repository');
const categoryRepository = require('../repositories/category.repository');
const transactionRepository = require('../repositories/transaction.repository');
const lendingRepository = require('../repositories/lending.repository');
const borrowingRepository = require('../repositories/borrowing.repository');
const dashboardRepository = require('../repositories/dashboard.repository');
const reportRepository = require('../repositories/report.repository');
const settingsRepository = require('../repositories/settings.repository');
const notificationRepository = require('../repositories/notification.repository');

jest.mock('../config/db', () => ({
  pool: { connect: jest.fn(), query: jest.fn(), end: jest.fn(), on: jest.fn() },
  query: jest.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
  withTransaction: jest.fn(async (cb) => cb({ query: jest.fn() })),
}));

jest.mock('../repositories/account.repository');
jest.mock('../repositories/category.repository');
jest.mock('../repositories/transaction.repository');
jest.mock('../repositories/lending.repository');
jest.mock('../repositories/borrowing.repository');
jest.mock('../repositories/dashboard.repository');
jest.mock('../repositories/report.repository');
jest.mock('../repositories/settings.repository');
jest.mock('../repositories/notification.repository');

describe('Stage 3 Financial APIs', () => {
  const userAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const userBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const accountId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const expenseCatId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const incomeCatId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const recordId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

  const tokenA = jwt.sign({ email: 'usera@munsi.local' }, env.jwt.accessSecret, {
    algorithm: env.jwt.algorithm,
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    subject: userAId,
    expiresIn: '15m',
  });
  const tokenB = jwt.sign({ email: 'userb@munsi.local' }, env.jwt.accessSecret, {
    algorithm: env.jwt.algorithm,
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    subject: userBId,
    expiresIn: '15m',
  });

  beforeEach(() => {
    jest.clearAllMocks();
    accountRepository.getPrimaryAccount.mockResolvedValue({
      id: accountId,
      user_id: userAId,
      currency: 'USD',
      opening_balance: '1000.00',
    });
  });

  describe('Expenses & Income CRUD + Validation', () => {
    it('creates an expense and rejects negative amounts', async () => {
      categoryRepository.findById.mockResolvedValue({
        id: expenseCatId,
        type: 'expense',
        is_archived: false,
      });
      transactionRepository.createTransaction.mockResolvedValue({ id: recordId });
      transactionRepository.findById.mockResolvedValue({
        id: recordId,
        type: 'expense',
        amount: '45.50',
        category_id: expenseCatId,
      });

      const validRes = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          amount: 45.5,
          categoryId: expenseCatId,
          transactionDate: '2026-12-08',
          paymentMethod: 'card',
          description: 'Groceries',
        });

      expect(validRes.status).toBe(201);
      expect(validRes.body.data.expense.amount).toBe('45.50');

      const invalidRes = await request(app)
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          amount: -10,
          categoryId: expenseCatId,
          transactionDate: '2026-12-08',
        });

      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.code).toBe('VALIDATION_ERROR');
    });

    it('creates an income record', async () => {
      categoryRepository.findById.mockResolvedValue({
        id: incomeCatId,
        type: 'income',
        is_archived: false,
      });
      transactionRepository.createTransaction.mockResolvedValue({ id: recordId });
      transactionRepository.findById.mockResolvedValue({
        id: recordId,
        type: 'income',
        amount: '2500.00',
        source: 'Acme Corp',
      });

      const res = await request(app)
        .post('/api/v1/income')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          amount: 2500,
          source: 'Acme Corp',
          categoryId: incomeCatId,
          transactionDate: '2026-12-01',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.income.amount).toBe('2500.00');
    });

    it('prevents cross-user access to another user expense', async () => {
      transactionRepository.findById.mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/expenses/${recordId}`)
        .set('Authorization', `Bearer ${tokenB}`);

      expect(res.status).toBe(404);
      expect(res.body.code).toBe('EXPENSE_NOT_FOUND');
    });
  });

  describe('Lending, Borrowing & Repayments Edge Cases', () => {
    it('rejects lending when expectedRepaymentDate is earlier than lendingDate', async () => {
      const res = await request(app)
        .post('/api/v1/lending')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          borrowerName: 'Rohan',
          amount: 500,
          lendingDate: '2026-12-10',
          expectedRepaymentDate: '2026-12-01',
        });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });

    it('records partial lending repayment and blocks over-repayment and duplicate idempotency key', async () => {
      lendingRepository.findById.mockResolvedValue({
        id: recordId,
        account_id: accountId,
        borrower_name: 'Rohan',
        original_amount: '500.00',
        remaining_amount: '500.00',
        currency: 'USD',
        status: 'pending',
      });
      lendingRepository.findRepaymentByIdempotencyKey.mockResolvedValue(null);
      lendingRepository.createRepayment.mockResolvedValue({ id: 'rep-1', amount: '200.00' });
      lendingRepository.updateBalanceAndStatus.mockResolvedValue({
        id: recordId,
        remaining_amount: '300.00',
        status: 'partially_paid',
      });
      transactionRepository.createTransaction.mockResolvedValue({ id: 'tx-1' });

      const partialRes = await request(app)
        .post(`/api/v1/lending/${recordId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Idempotency-Key', 'idem-1')
        .send({ amount: 200, repaymentDate: '2026-12-08' });

      expect(partialRes.status).toBe(201);
      expect(partialRes.body.data.record.remaining_amount).toBe('300.00');
      expect(partialRes.body.data.record.status).toBe('partially_paid');

      // Over-repayment (> 300 remaining)
      lendingRepository.findById.mockResolvedValue({
        id: recordId,
        account_id: accountId,
        borrower_name: 'Rohan',
        original_amount: '500.00',
        remaining_amount: '300.00',
        currency: 'USD',
        status: 'partially_paid',
      });

      const overRes = await request(app)
        .post(`/api/v1/lending/${recordId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: 350, repaymentDate: '2026-12-08' });

      expect(overRes.status).toBe(400);
      expect(overRes.body.code).toBe('OVERPAYMENT_NOT_ALLOWED');

      // Duplicate idempotency key
      lendingRepository.findRepaymentByIdempotencyKey.mockResolvedValue({ id: 'rep-1' });
      const dupRes = await request(app)
        .post(`/api/v1/lending/${recordId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('X-Idempotency-Key', 'idem-1')
        .send({ amount: 100, repaymentDate: '2026-12-08' });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.code).toBe('DUPLICATE_REPAYMENT');
    });

    it('records full borrowing repayment and sets status to paid', async () => {
      borrowingRepository.findById.mockResolvedValue({
        id: recordId,
        account_id: accountId,
        lender_name: 'Maya',
        original_amount: '300.00',
        remaining_amount: '300.00',
        currency: 'USD',
        status: 'pending',
      });
      borrowingRepository.findRepaymentByIdempotencyKey.mockResolvedValue(null);
      borrowingRepository.createRepayment.mockResolvedValue({ id: 'brep-1', amount: '300.00' });
      borrowingRepository.updateBalanceAndStatus.mockResolvedValue({
        id: recordId,
        remaining_amount: '0.00',
        status: 'paid',
      });
      transactionRepository.createTransaction.mockResolvedValue({ id: 'tx-2' });

      const res = await request(app)
        .post(`/api/v1/borrowing/${recordId}/repayments`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ amount: 300, repaymentDate: '2026-12-08' });

      expect(res.status).toBe(201);
      expect(res.body.data.record.status).toBe('paid');
      expect(res.body.data.record.remaining_amount).toBe('0.00');
    });
  });

  describe('Categories Safe Archival vs Deletion', () => {
    it('archives a category instead of deleting when referenced by transactions', async () => {
      categoryRepository.findById.mockResolvedValue({ id: expenseCatId, name: 'Food' });
      categoryRepository.countReferencedTransactions.mockResolvedValue(3);
      categoryRepository.archive.mockResolvedValue({
        id: expenseCatId,
        name: 'Food',
        is_archived: true,
      });

      const res = await request(app)
        .delete(`/api/v1/categories/${expenseCatId}`)
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.action).toBe('archived');
      expect(categoryRepository.remove).not.toHaveBeenCalled();
    });
  });

  describe('Dashboard, Reports (JSON/CSV/PDF), Settings & Notifications', () => {
    it('returns computed dashboard summary', async () => {
      dashboardRepository.getLifetimeAggregates.mockResolvedValue({
        opening_balance: '1000.00',
        total_income: '3000.00',
        total_expenses: '500.00',
        total_lent: '400.00',
        total_lending_repaid: '100.00',
        total_borrowed: '200.00',
        total_borrowing_repaid: '50.00',
      });
      dashboardRepository.getPeriodSpendingSummaries.mockResolvedValue({
        today_spending: '25.00',
        week_spending: '100.00',
        month_spending: '500.00',
        year_spending: '500.00',
      });
      dashboardRepository.getPeriodTotals.mockResolvedValue({
        period_income: '3000.00',
        period_expenses: '500.00',
      });
      dashboardRepository.getRecentTransactions.mockResolvedValue([]);
      dashboardRepository.getTopExpenseCategories.mockResolvedValue([]);
      dashboardRepository.getRepaymentHighlights.mockResolvedValue({
        pending: [],
        overdue: [],
        upcoming: [],
      });

      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.position.availableBalance).toBe('3350.00');
      expect(res.body.data.position.netFinancialPosition).toBe('3500.00');
    });

    it('exports expense report as CSV and PDF', async () => {
      reportRepository.getTransactionsForReport.mockResolvedValue([
        {
          transaction_date: '2026-12-08',
          category_name: 'Food',
          amount: '25.00',
          currency: 'USD',
          payment_method: 'cash',
          description: 'Lunch',
        },
      ]);
      reportRepository.getCategoryBreakdown.mockResolvedValue([]);

      const csvRes = await request(app)
        .get('/api/v1/reports/expenses?format=csv')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain('Food,25.00');

      const pdfRes = await request(app)
        .get('/api/v1/reports/expenses?format=pdf')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
    });

    it('retrieves settings and marks notifications as read', async () => {
      settingsRepository.getSettings.mockResolvedValue({ theme: 'dark', currency: 'USD' });
      notificationRepository.markAsRead.mockResolvedValue({ id: recordId, is_read: true });

      const settingsRes = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(settingsRes.status).toBe(200);
      expect(settingsRes.body.data.settings.theme).toBe('dark');

      const notifRes = await request(app)
        .patch(`/api/v1/notifications/${recordId}/read`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.notification.is_read).toBe(true);
    });
  });
});
