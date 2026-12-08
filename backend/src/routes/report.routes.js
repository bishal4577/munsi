const express = require('express');
const authenticate = require('../middlewares/auth');
const reportController = require('../controllers/report.controller');

const router = express.Router();

router.use(authenticate);

router.get('/expenses', reportController.expenses);
router.get('/income', reportController.income);
router.get('/financial-summary', reportController.financialSummary);

module.exports = router;
