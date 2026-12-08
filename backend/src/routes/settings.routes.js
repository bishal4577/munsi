const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const settingsController = require('../controllers/settings.controller');
const { updateSettingsSchema } = require('../validators/settings.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', settingsController.get);
router.put('/', validate(updateSettingsSchema), settingsController.update);

module.exports = router;
