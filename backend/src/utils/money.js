const Decimal = require('decimal.js');

/**
 * Decimal-safe monetary arithmetic utilities.
 *
 * Developer Note (Intermediate):
 * JavaScript `Number` uses IEEE-754 floating-point arithmetic, where
 * `0.1 + 0.2 === 0.30000000000000004`. Never use `Number` or `parseFloat`
 * for authoritative financial calculations. Always use `Decimal` and format
 * to 2 decimal places (`toFixed(2)`).
 */
function toDecimal(value) {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0);
  }
  return new Decimal(value);
}

function toFixedMoney(value) {
  return toDecimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

function addMoney(a, b) {
  return toDecimal(a).plus(toDecimal(b)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

function subMoney(a, b) {
  return toDecimal(a).minus(toDecimal(b)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

/**
 * Compute authoritative Munsi financial position totals from raw aggregates.
 *
 * Formulas:
 * - Outstanding Money Lent = Total Money Lent - Lending Repayments Received
 * - Outstanding Money Borrowed = Total Money Borrowed - Borrowing Repayments Made
 * - Available Balance = Opening Balance + Total Income - Total Expenses
 *                       - Outstanding Money Lent + Outstanding Money Borrowed
 * - Net Financial Position = Available Balance + Outstanding Money Lent
 *                            - Outstanding Money Borrowed
 */
function computeFinancialPosition({
  openingBalance = 0,
  totalIncome = 0,
  totalExpenses = 0,
  totalLent = 0,
  totalLendingRepaid = 0,
  totalBorrowed = 0,
  totalBorrowingRepaid = 0,
}) {
  const opening = toDecimal(openingBalance);
  const income = toDecimal(totalIncome);
  const expenses = toDecimal(totalExpenses);
  const lent = toDecimal(totalLent);
  const lendingRepaid = toDecimal(totalLendingRepaid);
  const borrowed = toDecimal(totalBorrowed);
  const borrowingRepaid = toDecimal(totalBorrowingRepaid);

  const outstandingLent = lent.minus(lendingRepaid);
  const outstandingBorrowed = borrowed.minus(borrowingRepaid);

  const availableBalance = opening
    .plus(income)
    .minus(expenses)
    .minus(outstandingLent)
    .plus(outstandingBorrowed);

  const netFinancialPosition = availableBalance.plus(outstandingLent).minus(outstandingBorrowed);

  return {
    openingBalance: toFixedMoney(opening),
    totalIncome: toFixedMoney(income),
    totalExpenses: toFixedMoney(expenses),
    totalLent: toFixedMoney(lent),
    totalLendingRepaid: toFixedMoney(lendingRepaid),
    outstandingLent: toFixedMoney(outstandingLent),
    totalBorrowed: toFixedMoney(borrowed),
    totalBorrowingRepaid: toFixedMoney(borrowingRepaid),
    outstandingBorrowed: toFixedMoney(outstandingBorrowed),
    availableBalance: toFixedMoney(availableBalance),
    netFinancialPosition: toFixedMoney(netFinancialPosition),
  };
}

module.exports = {
  Decimal,
  toDecimal,
  toFixedMoney,
  addMoney,
  subMoney,
  computeFinancialPosition,
};
