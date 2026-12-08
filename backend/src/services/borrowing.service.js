const AppError = require('../utils/AppError');
const { withTransaction } = require('../config/db');
const { toDecimal, toFixedMoney } = require('../utils/money');
const accountRepository = require('../repositories/account.repository');
const borrowingRepository = require('../repositories/borrowing.repository');
const transactionRepository = require('../repositories/transaction.repository');

async function listBorrowing(userId, filters) {
  return borrowingRepository.listByUser(userId, filters);
}

async function getBorrowingById(userId, id) {
  const record = await borrowingRepository.findById(userId, id);
  if (!record) {
    throw new AppError('Borrowing record not found', 404, 'BORROWING_NOT_FOUND');
  }
  const repayments = await borrowingRepository.listRepayments(userId, id);
  return { record, repayments };
}

async function createBorrowing(userId, payload) {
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

    const record = await borrowingRepository.createRecord(
      {
        userId,
        accountId: account.id,
        lenderName: payload.lenderName,
        lenderContact: payload.lenderContact,
        amount,
        currency: account.currency,
        borrowingDate: payload.borrowingDate,
        expectedRepaymentDate: payload.expectedRepaymentDate,
        status: initialStatus,
        notes: payload.notes,
      },
      client
    );

    // Record in unified transactions ledger (borrowing is NOT income)
    await transactionRepository.createTransaction(
      {
        userId,
        accountId: account.id,
        type: 'borrowing',
        amount,
        currency: account.currency,
        transactionDate: payload.borrowingDate,
        paymentMethod: payload.paymentMethod,
        source: payload.lenderName,
        description: `Borrowed from ${payload.lenderName}`,
        notes: payload.notes,
        referenceId: record.id,
      },
      client
    );

    return record;
  });
}

async function recordBorrowingRepayment(userId, borrowingId, payload, headerIdempotencyKey = null) {
  const idempotencyKey = payload.idempotencyKey || headerIdempotencyKey || null;

  return withTransaction(async (client) => {
    const record = await borrowingRepository.findById(userId, borrowingId, client, {
      forUpdate: true,
    });
    if (!record) {
      throw new AppError('Borrowing record not found', 404, 'BORROWING_NOT_FOUND');
    }

    if (idempotencyKey) {
      const duplicate = await borrowingRepository.findRepaymentByIdempotencyKey(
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
      throw new AppError('This borrowing record is already fully paid', 400, 'ALREADY_PAID');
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

    const repayment = await borrowingRepository.createRepayment(
      {
        userId,
        borrowingRecordId: record.id,
        accountId: record.account_id,
        amount: toFixedMoney(repaymentAmount),
        repaymentDate: payload.repaymentDate,
        paymentMethod: payload.paymentMethod,
        notes: payload.notes,
        idempotencyKey,
      },
      client
    );

    const updatedRecord = await borrowingRepository.updateBalanceAndStatus(
      userId,
      record.id,
      {
        remainingAmount: toFixedMoney(newRemaining),
        status: newStatus,
      },
      client
    );

    // Record repayment in unified ledger (repayment is NOT an expense)
    await transactionRepository.createTransaction(
      {
        userId,
        accountId: record.account_id,
        type: 'borrowing_repayment',
        amount: toFixedMoney(repaymentAmount),
        currency: record.currency,
        transactionDate: payload.repaymentDate,
        paymentMethod: payload.paymentMethod,
        source: record.lender_name,
        description: `Repayment made to ${record.lender_name}`,
        notes: payload.notes,
        referenceId: repayment.id,
      },
      client
    );

    return { record: updatedRecord, repayment };
  });
}

module.exports = {
  listBorrowing,
  getBorrowingById,
  createBorrowing,
  recordBorrowingRepayment,
};
