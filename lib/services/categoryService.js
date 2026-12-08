import { Op, UniqueConstraintError } from 'sequelize';
import db from '@/db/index.js';
import { getVendorPlan, categoryLimitError } from '@/lib/plan-limits';
import { ServiceError } from './serviceError';

const SLUG_TAKEN = 'Category slug exists';

export async function createCategory(vendorId, { name, slug }, options = {}) {
  if (!name || !slug) throw new ServiceError(400, 'Missing fields');
  const limitError = await categoryLimitError(vendorId, options.plan || (await getVendorPlan(vendorId)));
  if (limitError) throw new ServiceError(403, limitError);
  if (await db.Category.findOne({ where: { vendorId, slug } })) throw new ServiceError(409, SLUG_TAKEN);

  const last = await db.Category.findOne({ where: { vendorId }, order: [['position', 'DESC']], attributes: ['position'] });
  try {
    return await db.Category.create({ vendorId, name, slug, position: (last?.position ?? -1) + 1 });
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new ServiceError(409, SLUG_TAKEN);
    throw error;
  }
}

export async function updateCategory(vendorId, categoryId, { name, slug }) {
  if (!name || !slug) throw new ServiceError(400, 'Missing fields');
  const category = await db.Category.findOne({ where: { id: categoryId, vendorId } });
  if (!category) throw new ServiceError(404, 'Category not found');
  if (await db.Category.findOne({ where: { vendorId, slug, id: { [Op.ne]: categoryId } } })) {
    throw new ServiceError(409, SLUG_TAKEN);
  }
  category.name = name;
  category.slug = slug;
  await category.save();
  return category;
}

export async function reorderCategories(vendorId, ids) {
  if (!Array.isArray(ids) || ids.length === 0) throw new ServiceError(400, 'Missing or invalid ids array');
  const categories = await db.Category.findAll({ where: { vendorId }, attributes: ['id'] });
  const own = new Set(categories.map((c) => c.id));
  if (!ids.every((id) => own.has(id))) throw new ServiceError(400, 'Invalid category id');
  for (let i = 0; i < ids.length; i++) {
    await db.Category.update({ position: i }, { where: { id: ids[i] } });
  }
}
