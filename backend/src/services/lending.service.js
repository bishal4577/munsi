const AppError = require('../utils/AppError');
const { withTransaction } = require('../config/db');
const { toDecimal, toFixedMoney } = require('../utils/money');
const accountRepository = require('../repositories/account.repository');
const lendingRepository = require('../repositories/lending.repository');
const transactionRepository = require('../repositories/transaction.repository');

async function listLending(userId, filters) {
  return lendingRepository.listByUser(userId, filters);
}

async function getLendingById(userId, id) {
  const record = await lendingRepository.findById(userId, id);
  if (!record) {
    throw new AppError('Lending record not found', 404, 'LENDING_NOT_FOUND');
  }
  const repayments = await lendingRepository.listRepayments(userId, id);
  return { record, repayments };
}

async function createLending(userId, payload) {
  return withTransaction(async (client) => {
    const account = await accountRepository.getPrimaryAccount(userId, client);
    if (!account) {
      throw new AppError('Primary account not found', 404, 'ACCOUNT_NOT_FOUND');
    }

    const amount = toFixedMoney(payload.amount);
    const today = new Date().toISOString().slice(0, 10);
    const initialStatus =
      payload.expectedRepaymentDate && payload.expectedRepaymentDate < today
        ? 'overdue'
        : 'pending';

    const record = await lendingRepository.createRecord(
      {
        userId,
        accountId: account.id,
        borrowerName: payload.borrowerName,
        borrowerContact: payload.borrowerContact,
        amount,
        currency: account.currency,
        lendingDate: payload.lendingDate,
        expectedRepaymentDate: payload.expectedRepaymentDate,
        status: initialStatus,
        notes: payload.notes,
      },
      client
    );

    // Record in unified transactions ledger (lending is NOT an expense)
    await transactionRepository.createTransaction(
      {
        userId,
        accountId: account.id,
        type: 'lending',
        amount,
        currency: account.currency,
        transactionDate: payload.lendingDate,
        paymentMethod: payload.paymentMethod,
        source: payload.borrowerName,
        description: `Lent to ${payload.borrowerName}`,
        notes: payload.notes,
        referenceId: record.id,
      },
      client
    );

    return record;
  });
}

async function recordLendingRepayment(userId, lendingId, payload, headerIdempotencyKey = null) {
  const idempotencyKey = payload.idempotencyKey || headerIdempotencyKey || null;

  return withTransaction(async (client) => {
    // Lock row to prevent concurrent over-repayment race conditions
    const record = await lendingRepository.findById(userId, lendingId, client, { forUpdate: true });
    if (!record) {
      throw new AppError('Lending record not found', 404, 'LENDING_NOT_FOUND');
    }

    if (idempotencyKey) {
      const duplicate = await lendingRepository.findRepaymentByIdempotencyKey(
        userId,
        idempotencyKey,
        client
      );
      if (duplicate) {
        throw new AppError('Duplicate repayment submission', 409, 'DUPLICATE_REPAYMENT');
      }
    }

    const repaymentAmount = toDecimal(payload.amount);
    const remaining = toDecimal(record.remaining_amount);

    if (remaining.lte(0)) {
      throw new AppError('This lending record is already fully paid', 400, 'ALREADY_PAID');
    }

    if (repaymentAmount.gt(remaining)) {
      throw new AppError(
        `Repayment amount (${toFixedMoney(repaymentAmount)}) exceeds remaining balance (${toFixedMoney(remaining)})`,
        400,
        'OVERPAYMENT_NOT_ALLOWED'
      );
    }

    const newRemaining = remaining.minus(repaymentAmount);
    const newStatus = newRemaining.eq(0) ? 'paid' : 'partially_paid';

    const repayment = await lendingRepository.createRepayment(
      {
        userId,
        lendingRecordId: record.id,
        accountId: record.account_id,
        amount: toFixedMoney(repaymentAmount),
        repaymentDate: payload.repaymentDate,
        paymentMethod: payload.paymentMethod,
        notes: payload.notes,
        idempotencyKey,
      },
      client
    );

    const updatedRecord = await lendingRepository.updateBalanceAndStatus(
      userId,
      record.id,
      {
        remainingAmount: toFixedMoney(newRemaining),
        status: newStatus,
      },
      client
    );

    // Record repayment in unified ledger (repayment is NOT income)
    await transactionRepository.createTransaction(
      {
        userId,
        accountId: record.account_id,
        type: 'lending_repayment',
        amount: toFixedMoney(repaymentAmount),
        currency: record.currency,
        transactionDate: payload.repaymentDate,
        paymentMethod: payload.paymentMethod,
        source: record.borrower_name,
        description: `Repayment received from ${record.borrower_name}`,
        notes: payload.notes,
        referenceId: repayment.id,
      },
      client
    );

    return { record: updatedRecord, repayment };
  });
}

module.exports = {
  listLending,
  getLendingById,
  createLending,
  recordLendingRepayment,
};
