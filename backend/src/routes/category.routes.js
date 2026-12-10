const express = require('express');
const authenticate = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { uuidParamSchema } = require('../validators/common.validator');
const categoryController = require('../controllers/category.controller');
const { createCategorySchema, updateCategorySchema } = require('../validators/category.validator');

const router = express.Router();

// All category endpoints require an authenticated user (`req.user.id` scopes all queries)
router.use(authenticate);

router.get('/', categoryController.list);
router.post('/', validate(createCategorySchema), categoryController.create);
router.put(
  '/:id',
  validate(uuidParamSchema, 'params'),
  validate(updateCategorySchema),
  categoryController.update
);
router.delete('/:id', validate(uuidParamSchema, 'params'), categoryController.remove);

module.exports = router;
