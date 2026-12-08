const express = require('express');
const authenticate = require('../middlewares/auth');
const dashboardController = require('../controllers/dashboard.controller');

const router = express.Router();

router.use(authenticate);

router.get('/summary', dashboardController.summary);
router.get('/analytics', dashboardController.analytics);

module.exports = router;
