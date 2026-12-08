const AppError = require('../utils/AppError');
const transactionRepository = require('../repositories/transaction.repository');

async function list(req, res, next) {
  try {
    const result = await transactionRepository.listTransactions(req.user.id, req.query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function getById(req, res, next) {
  try {
    const transaction = await transactionRepository.findById(req.user.id, req.params.id);
    if (!transaction) {
      throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
    }
    res.status(200).json({ success: true, data: { transaction } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  getById,
};
