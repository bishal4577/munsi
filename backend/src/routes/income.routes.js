const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const incomeController = require('../controllers/income.controller');
const { createIncomeSchema, updateIncomeSchema } = require('../validators/transaction.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', incomeController.list);
router.post('/', validate(createIncomeSchema), incomeController.create);
router.put('/:id', validate(updateIncomeSchema), incomeController.update);
router.delete('/:id', incomeController.remove);

module.exports = router;
