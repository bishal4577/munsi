const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { reportQuerySchema } = require('../validators/common.validator');
const { createRateLimiter } = require('../middlewares/rateLimit');
const reportController = require('../controllers/report.controller');

const router = express.Router();

router.use(authenticate);
router.use(createRateLimiter({ windowMs: 10 * 60 * 1000, max: 30, code: 'REPORT_RATE_LIMITED' }));

router.get('/expenses', validate(reportQuerySchema, 'query'), reportController.expenses);
router.get('/income', validate(reportQuerySchema, 'query'), reportController.income);
router.get(
  '/financial-summary',
  validate(reportQuerySchema, 'query'),
  reportController.financialSummary
);

module.exports = router;
