import { z } from 'zod';
import db from '@/db/index.js';
import { createCategory, updateCategory, reorderCategories } from '@/lib/services/categoryService';
import { ToolError } from './errors';

const name = z.string().trim().min(1).max(100);
const slug = z.string().regex(/^[A-Za-z0-9-]+$/, 'Solo letras, números y guiones.').max(100);

const slugify = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'categoria';

const serialize = (c) => ({ categoryId: c.id, name: c.name, slug: c.slug, position: c.position });

async function list(store) {
  const rows = await db.Category.findAll({ where: { vendorId: store.id }, order: [['position', 'ASC'], ['name', 'ASC']] });
  return { categories: rows.map(serialize) };
}

async function find(store, categoryId) {
  const category = await db.Category.findOne({ where: { id: categoryId, vendorId: store.id } });
  if (!category) throw new ToolError('not_found', 'Categoría no encontrada.');
  return category;
}

export const categoryTools = [
  { name: 'list_categories', title: 'Lista de categorías', input: {}, run: ({ store }) => list(store) },
  {
    name: 'create_category',
    title: 'Crear categoría',
    write: true,
    creates: true,
    input: { name, slug: slug.optional() },
    async run({ store, plan }, args) {
      const category = await createCategory(store.id, { name: args.name, slug: args.slug || slugify(args.name) }, { plan });
      return { data: { category: serialize(category) }, resourceId: category.id };
    },
    replay: async ({ store }, id) => ({ category: serialize(await find(store, id)) }),
  },
  {
    name: 'update_category',
    title: 'Editar categoría',
    write: true,
    input: { categoryId: z.uuid(), name: name.optional(), slug: slug.optional() },
    async run({ store }, args) {
      const current = await find(store, args.categoryId);
      const category = await updateCategory(store.id, args.categoryId, { name: args.name || current.name, slug: args.slug || current.slug });
      return { category: serialize(category) };
    },
  },
  {
    name: 'reorder_categories',
    title: 'Ordenar categorías',
    description: 'Las categorías indicadas quedan primero, en ese orden; el resto conserva su orden detrás.',
    write: true,
    input: { categoryIds: z.array(z.uuid()).min(1).max(500) },
    async run({ store }, { categoryIds }) {
      const { categories } = await list(store);
      const ids = [...new Set(categoryIds)];
      if (!ids.every((id) => categories.some((c) => c.categoryId === id))) throw new ToolError('not_found', 'Alguna de las categorías no es de esta tienda.');
      await reorderCategories(store.id, [...ids, ...categories.map((c) => c.categoryId).filter((id) => !ids.includes(id))]);
      return list(store);
    },
  },
];
