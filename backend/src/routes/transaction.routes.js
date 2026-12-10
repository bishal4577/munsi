const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { uuidParamSchema } = require('../validators/common.validator');
const transactionController = require('../controllers/transaction.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', transactionController.list);
router.get('/:id', validate(uuidParamSchema, 'params'), transactionController.getById);

module.exports = router;
