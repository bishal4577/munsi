const AppError = require('../utils/AppError');
const { toFixedMoney } = require('../utils/money');
const accountRepository = require('../repositories/account.repository');
const categoryRepository = require('../repositories/category.repository');
const transactionRepository = require('../repositories/transaction.repository');

async function validateExpenseCategory(userId, categoryId) {
  const category = await categoryRepository.findById(userId, categoryId);
  if (!category || category.type !== 'expense' || category.is_archived) {
    throw new AppError('Valid active expense category is required', 400, 'INVALID_CATEGORY');
  }
  return category;
}

async function listExpenses(userId, filters) {
  return transactionRepository.listTransactions(userId, { ...filters, type: 'expense' });
}

async function getExpense(userId, expenseId) {
  const expense = await transactionRepository.findById(userId, expenseId, 'expense');
  if (!expense) {
    throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');
  }
  return expense;
}

async function createExpense(userId, payload) {
  await validateExpenseCategory(userId, payload.categoryId);
  const account = await accountRepository.getPrimaryAccount(userId);
  if (!account) {
    throw new AppError('Primary account not found', 404, 'ACCOUNT_NOT_FOUND');
  }

  const created = await transactionRepository.createTransaction({
    userId,
    accountId: account.id,
    categoryId: payload.categoryId,
    type: 'expense',
    amount: toFixedMoney(payload.amount),
    currency: account.currency,
    transactionDate: payload.transactionDate,
    paymentMethod: payload.paymentMethod,
    description: payload.description,
    notes: payload.notes,
    receiptUrl: payload.receiptUrl || null,
  });

  return transactionRepository.findById(userId, created.id, 'expense');
}

async function updateExpense(userId, expenseId, payload) {
  const existing = await transactionRepository.findById(userId, expenseId, 'expense');
  if (!existing) {
    throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');
  }

  if (payload.categoryId) {
    await validateExpenseCategory(userId, payload.categoryId);
  }

  const updateFields = { ...payload };
  if (payload.amount !== undefined) {
    updateFields.amount = toFixedMoney(payload.amount);
  }

  return transactionRepository.updateTransaction(userId, expenseId, 'expense', updateFields);
}

async function deleteExpense(userId, expenseId) {
  const deleted = await transactionRepository.deleteTransaction(userId, expenseId, 'expense');
  if (!deleted) {
    throw new AppError('Expense not found', 404, 'EXPENSE_NOT_FOUND');
  }
}

module.exports = {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
};
