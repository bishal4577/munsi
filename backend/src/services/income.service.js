const AppError = require('../utils/AppError');
const { toFixedMoney } = require('../utils/money');
const accountRepository = require('../repositories/account.repository');
const categoryRepository = require('../repositories/category.repository');
const transactionRepository = require('../repositories/transaction.repository');

async function validateIncomeCategory(userId, categoryId) {
  const category = await categoryRepository.findById(userId, categoryId);
  if (!category || category.type !== 'income' || category.is_archived) {
    throw new AppError('Valid active income category is required', 400, 'INVALID_CATEGORY');
  }
  return category;
}

async function listIncome(userId, filters) {
  return transactionRepository.listTransactions(userId, { ...filters, type: 'income' });
}

async function createIncome(userId, payload) {
  await validateIncomeCategory(userId, payload.categoryId);
  const account = await accountRepository.getPrimaryAccount(userId);
  if (!account) {
    throw new AppError('Primary account not found', 404, 'ACCOUNT_NOT_FOUND');
  }

  const created = await transactionRepository.createTransaction({
    userId,
    accountId: account.id,
    categoryId: payload.categoryId,
    type: 'income',
    amount: toFixedMoney(payload.amount),
    currency: account.currency,
    transactionDate: payload.transactionDate,
    paymentMethod: payload.paymentMethod,
    source: payload.source,
    description: payload.description,
    notes: payload.notes,
  });

  return transactionRepository.findById(userId, created.id, 'income');
}

async function updateIncome(userId, incomeId, payload) {
  const existing = await transactionRepository.findById(userId, incomeId, 'income');
  if (!existing) {
    throw new AppError('Income record not found', 404, 'INCOME_NOT_FOUND');
  }

  if (payload.categoryId) {
    await validateIncomeCategory(userId, payload.categoryId);
  }

  const updateFields = { ...payload };
  if (payload.amount !== undefined) {
    updateFields.amount = toFixedMoney(payload.amount);
  }

  return transactionRepository.updateTransaction(userId, incomeId, 'income', updateFields);
}

async function deleteIncome(userId, incomeId) {
  const deleted = await transactionRepository.deleteTransaction(userId, incomeId, 'income');
  if (!deleted) {
    throw new AppError('Income record not found', 404, 'INCOME_NOT_FOUND');
  }
}

module.exports = {
  listIncome,
  createIncome,
  updateIncome,
  deleteIncome,
};
