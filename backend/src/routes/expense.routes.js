const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const expenseController = require('../controllers/expense.controller');
const { createExpenseSchema, updateExpenseSchema } = require('../validators/transaction.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', expenseController.list);
router.post('/', validate(createExpenseSchema), expenseController.create);
router.get('/:id', expenseController.getById);
router.put('/:id', validate(updateExpenseSchema), expenseController.update);
router.delete('/:id', expenseController.remove);

module.exports = router;
