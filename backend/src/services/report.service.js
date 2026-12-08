const reportRepository = require('../repositories/report.repository');
const dashboardRepository = require('../repositories/dashboard.repository');
const { computeFinancialPosition, toDecimal, toFixedMoney } = require('../utils/money');
const { buildCsv, buildPdfBuffer } = require('../utils/export');

async function getExpenseReport(userId, filters) {
  const [rows, byCategory] = await Promise.all([
    reportRepository.getTransactionsForReport(userId, 'expense', filters),
    reportRepository.getCategoryBreakdown(userId, 'expense', filters),
  ]);

  const total = rows.reduce((acc, r) => acc.plus(toDecimal(r.amount)), toDecimal(0));

  return {
    totalExpenses: toFixedMoney(total),
    count: rows.length,
    byCategory,
    transactions: rows,
  };
}

async function getIncomeReport(userId, filters) {
  const [rows, byCategory] = await Promise.all([
    reportRepository.getTransactionsForReport(userId, 'income', filters),
    reportRepository.getCategoryBreakdown(userId, 'income', filters),
  ]);

  const total = rows.reduce((acc, r) => acc.plus(toDecimal(r.amount)), toDecimal(0));

  return {
    totalIncome: toFixedMoney(total),
    count: rows.length,
    byCategory,
    transactions: rows,
  };
}

async function getFinancialSummaryReport(userId, filters) {
  const [aggregates, periodTotals, repayments] = await Promise.all([
    dashboardRepository.getLifetimeAggregates(userId),
    dashboardRepository.getPeriodTotals(userId, filters.startDate, filters.endDate),
    dashboardRepository.getRepaymentHighlights(userId),
  ]);

  const position = computeFinancialPosition({
    openingBalance: aggregates.opening_balance,
    totalIncome: aggregates.total_income,
    totalExpenses: aggregates.total_expenses,
    totalLent: aggregates.total_lent,
    totalLendingRepaid: aggregates.total_lending_repaid,
    totalBorrowed: aggregates.total_borrowed,
    totalBorrowingRepaid: aggregates.total_borrowing_repaid,
  });

  return {
    position,
    period: {
      startDate: filters.startDate || null,
      endDate: filters.endDate || null,
      income: toFixedMoney(periodTotals.period_income),
      expenses: toFixedMoney(periodTotals.period_expenses),
    },
    outstandingReceivables: position.outstandingLent,
    outstandingLiabilities: position.outstandingBorrowed,
    pendingRepaymentsCount: repayments.pending.length,
    overdueRepaymentsCount: repayments.overdue.length,
  };
}

async function exportExpenseReport(userId, filters, format) {
  const report = await getExpenseReport(userId, filters);
  const columns = [
    { key: 'transaction_date', label: 'Date' },
    { key: 'category_name', label: 'Category' },
    { key: 'amount', label: 'Amount' },
    { key: 'currency', label: 'Currency' },
    { key: 'payment_method', label: 'Payment Method' },
    { key: 'description', label: 'Description' },
  ];

  if (format === 'csv') {
    return {
      contentType: 'text/csv',
      filename: 'munsi-expense-report.csv',
      body: buildCsv(columns, report.transactions),
    };
  }

  if (format === 'pdf') {
    const buffer = await buildPdfBuffer({
      title: 'Expense Report',
      subtitle: `Total Expenses: ${report.totalExpenses} (${report.count} records)`,
      columns,
      rows: report.transactions,
    });
    return {
      contentType: 'application/pdf',
      filename: 'munsi-expense-report.pdf',
      body: buffer,
    };
  }

  return null;
}

async function exportIncomeReport(userId, filters, format) {
  const report = await getIncomeReport(userId, filters);
  const columns = [
    { key: 'transaction_date', label: 'Date' },
    { key: 'source', label: 'Source' },
    { key: 'category_name', label: 'Category' },
    { key: 'amount', label: 'Amount' },
    { key: 'currency', label: 'Currency' },
    { key: 'description', label: 'Description' },
  ];

  if (format === 'csv') {
    return {
      contentType: 'text/csv',
      filename: 'munsi-income-report.csv',
      body: buildCsv(columns, report.transactions),
    };
  }

  if (format === 'pdf') {
    const buffer = await buildPdfBuffer({
      title: 'Income Report',
      subtitle: `Total Income: ${report.totalIncome} (${report.count} records)`,
      columns,
      rows: report.transactions,
    });
    return {
      contentType: 'application/pdf',
      filename: 'munsi-income-report.pdf',
      body: buffer,
    };
  }

  return null;
}

async function exportFinancialSummaryReport(userId, filters, format) {
  const summary = await getFinancialSummaryReport(userId, filters);
  const rows = [
    { metric: 'Opening Balance', value: summary.position.openingBalance },
    { metric: 'Total Income', value: summary.position.totalIncome },
    { metric: 'Total Expenses', value: summary.position.totalExpenses },
    { metric: 'Outstanding Money Lent', value: summary.position.outstandingLent },
    { metric: 'Outstanding Money Borrowed', value: summary.position.outstandingBorrowed },
    { metric: 'Available Balance', value: summary.position.availableBalance },
    { metric: 'Net Financial Position', value: summary.position.netFinancialPosition },
  ];
  const columns = [
    { key: 'metric', label: 'Metric' },
    { key: 'value', label: 'Amount' },
  ];

  if (format === 'csv') {
    return {
      contentType: 'text/csv',
      filename: 'munsi-financial-summary.csv',
      body: buildCsv(columns, rows),
    };
  }

  if (format === 'pdf') {
    const buffer = await buildPdfBuffer({
      title: 'Financial Summary Report',
      subtitle: 'Authoritative Munsi Financial Position',
      columns,
      rows,
    });
    return {
      contentType: 'application/pdf',
      filename: 'munsi-financial-summary.pdf',
      body: buffer,
    };
  }

  return null;
}

module.exports = {
  getExpenseReport,
  getIncomeReport,
  getFinancialSummaryReport,
  exportExpenseReport,
  exportIncomeReport,
  exportFinancialSummaryReport,
};
