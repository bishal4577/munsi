const dashboardRepository = require('../repositories/dashboard.repository');
const { computeFinancialPosition, toFixedMoney } = require('../utils/money');

async function getSummary(userId, { startDate, endDate } = {}) {
  const [aggregates, spending, periodTotals, recentTransactions, topCategories, repayments] =
    await Promise.all([
      dashboardRepository.getLifetimeAggregates(userId),
      dashboardRepository.getPeriodSpendingSummaries(userId),
      dashboardRepository.getPeriodTotals(userId, startDate, endDate),
      dashboardRepository.getRecentTransactions(userId, 8),
      dashboardRepository.getTopExpenseCategories(userId, startDate, endDate, 5),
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
    periodTotals: {
      income: toFixedMoney(periodTotals.period_income),
      expenses: toFixedMoney(periodTotals.period_expenses),
    },
    spendingSummary: {
      today: toFixedMoney(spending.today_spending),
      thisWeek: toFixedMoney(spending.week_spending),
      thisMonth: toFixedMoney(spending.month_spending),
      thisYear: toFixedMoney(spending.year_spending),
    },
    recentTransactions,
    topCategories,
    repayments,
  };
}

async function getAnalytics(userId, { startDate, endDate, months = 6 } = {}) {
  const [monthlySeries, categoryBreakdown] = await Promise.all([
    dashboardRepository.getMonthlyIncomeVsExpenses(userId, Number(months) || 6),
    dashboardRepository.getTopExpenseCategories(userId, startDate, endDate, 12),
  ]);

  return {
    monthlySeries,
    categoryBreakdown,
  };
}

module.exports = {
  getSummary,
  getAnalytics,
};
