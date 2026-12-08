const categoryService = require('../services/category.service');

async function list(req, res, next) {
  try {
    const categories = await categoryService.listCategories(req.user.id, req.query);
    res.status(200).json({ success: true, data: { categories } });
  } catch (error) {
    next(error);
  }
}

async function create(req, res, next) {
  try {
    const category = await categoryService.createCategory(req.user.id, req.body);
    res.status(201).json({ success: true, data: { category } });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const category = await categoryService.updateCategory(req.user.id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { category } });
  } catch (error) {
    next(error);
  }
}

async function remove(req, res, next) {
  try {
    const result = await categoryService.deleteOrArchiveCategory(req.user.id, req.params.id);
    res.status(200).json({
      success: true,
      message:
        result.action === 'archived'
          ? 'Category is referenced by existing transactions and was archived.'
          : 'Category deleted successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  create,
  update,
  remove,
};
