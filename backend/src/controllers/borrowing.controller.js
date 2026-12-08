const borrowingService = require('../services/borrowing.service');

async function list(req, res, next) {
  try {
    const result = await borrowingService.listBorrowing(req.user.id, req.query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function getById(req, res, next) {
  try {
    const result = await borrowingService.getBorrowingById(req.user.id, req.params.id);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const record = await borrowingService.createBorrowing(req.user.id, req.body);
    res.status(201).json({ success: true, data: { record } });
  } catch (error) {
    next(error);
  }
}

async function addRepayment(req, res, next) {
  try {
    const idempotencyKey = req.headers['x-idempotency-key'] || null;
    const result = await borrowingService.recordBorrowingRepayment(
      req.user.id,
      req.params.id,
      req.body,
      idempotencyKey
    );
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  getById,
  create,
  addRepayment,
};
