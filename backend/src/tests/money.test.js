const { computeFinancialPosition, addMoney, subMoney } = require('../utils/money');

describe('Decimal-safe Money & Financial Position Calculations', () => {
  it('avoids IEEE-754 floating-point drift on decimal additions', () => {
    expect(addMoney('0.10', '0.20')).toBe('0.30');
    expect(subMoney('100.00', '33.33')).toBe('66.67');
  });

  it('computes Available Balance, Outstanding Debt, and Net Financial Position accurately', () => {
    const result = computeFinancialPosition({
      openingBalance: '1000.00',
      totalIncome: '5000.50',
      totalExpenses: '1200.25',
      totalLent: '800.00',
      totalLendingRepaid: '300.00',
      totalBorrowed: '400.00',
      totalBorrowingRepaid: '150.00',
    });

    // Outstanding Lent = 800 - 300 = 500.00
    // Outstanding Borrowed = 400 - 150 = 250.00
    // Available Balance = 1000 + 5000.50 - 1200.25 - 500.00 + 250.00 = 4550.25
    // Net Financial Position = 4550.25 + 500.00 - 250.00 = 4800.25
    expect(result.outstandingLent).toBe('500.00');
    expect(result.outstandingBorrowed).toBe('250.00');
    expect(result.availableBalance).toBe('4550.25');
    expect(result.netFinancialPosition).toBe('4800.25');
  });
});
