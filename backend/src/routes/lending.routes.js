const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { uuidParamSchema } = require('../validators/common.validator');
const lendingController = require('../controllers/lending.controller');
const { createLendingSchema, createRepaymentSchema } = require('../validators/debt.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', lendingController.list);
router.post('/', validate(createLendingSchema), lendingController.create);
router.get('/:id', validate(uuidParamSchema, 'params'), lendingController.getById);
router.post(
  '/:id/repayments',
  validate(uuidParamSchema, 'params'),
  validate(createRepaymentSchema),
  lendingController.addRepayment
);

module.exports = router;
