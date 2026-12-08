const AppError = require('../utils/AppError');
const categoryRepository = require('../repositories/category.repository');

async function listCategories(userId, filters) {
  return categoryRepository.listByUser(userId, {
    type: filters.type,
    includeArchived: filters.includeArchived === 'true',
  });
}

async function createCategory(userId, payload) {
  return categoryRepository.create(userId, payload);
}

async function updateCategory(userId, categoryId, payload) {
  const existing = await categoryRepository.findById(userId, categoryId);
  if (!existing) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }
  return categoryRepository.update(userId, categoryId, payload);
}

/**
 * Safe category deletion:
 * If any transactions reference this category, archive it instead of deleting
 * so historical financial reports never lose category attribution.
 */
async function deleteOrArchiveCategory(userId, categoryId) {
  const existing = await categoryRepository.findById(userId, categoryId);
  if (!existing) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  const refCount = await categoryRepository.countReferencedTransactions(userId, categoryId);
  if (refCount > 0) {
    const archived = await categoryRepository.archive(userId, categoryId);
    return { action: 'archived', category: archived };
  }

  await categoryRepository.remove(userId, categoryId);
  return { action: 'deleted', category: existing };
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteOrArchiveCategory,
};
