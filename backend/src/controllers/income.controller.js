const incomeService = require('../services/income.service');

async function list(req, res, next) {
  try {
    const result = await incomeService.listIncome(req.user.id, req.query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const income = await incomeService.createIncome(req.user.id, req.body);
    res.status(201).json({ success: true, data: { income } });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const income = await incomeService.updateIncome(req.user.id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { income } });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    await incomeService.deleteIncome(req.user.id, req.params.id);
    res.status(200).json({ success: true, message: 'Income record deleted successfully' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  create,
  update,
  remove,
};
