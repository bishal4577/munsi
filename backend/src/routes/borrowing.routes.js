const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const borrowingController = require('../controllers/borrowing.controller');
const { createBorrowingSchema, createRepaymentSchema } = require('../validators/debt.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', borrowingController.list);
router.post('/', validate(createBorrowingSchema), borrowingController.create);
router.get('/:id', borrowingController.getById);
router.post('/:id/repayments', validate(createRepaymentSchema), borrowingController.addRepayment);

module.exports = router;
