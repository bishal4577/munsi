const express = require('express');
const authenticate = require('../middlewares/auth');
const transactionController = require('../controllers/transaction.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', transactionController.list);
router.get('/:id', transactionController.getById);

module.exports = router;
