const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { uuidParamSchema } = require('../validators/common.validator');
const expenseController = require('../controllers/expense.controller');
const { createExpenseSchema, updateExpenseSchema } = require('../validators/transaction.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', expenseController.list);
router.post('/', validate(createExpenseSchema), expenseController.create);
router.get('/:id', validate(uuidParamSchema, 'params'), expenseController.getById);
router.put(
  '/:id',
  validate(uuidParamSchema, 'params'),
  validate(updateExpenseSchema),
  expenseController.update
);
router.delete('/:id', validate(uuidParamSchema, 'params'), expenseController.remove);

module.exports = router;
