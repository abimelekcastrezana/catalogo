import { Op } from 'sequelize';
import { z } from 'zod';
import db from '@/db/index.js';
import { createProduct, updateProduct, duplicateProduct, reorderProducts } from '@/lib/services/productService';
import { visibleProductIds } from '@/lib/plan-limits';
import { KIND_CARD, CARD_MAX_VALUES, withSortedRelations } from '@/app/lib/products';
import { ToolError } from './errors';
import { money, publicUrl } from './format';

const text = (max) => z.string().trim().max(max);
const amount = z.number().min(0).max(99999999);

// Campos que solo existen en planes con funciones completas.
const FULL_ONLY = {
  sku: text(100).nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  badge: z.enum(['nuevo', 'oferta', 'premium', 'mas_vendido']).nullable().optional(),
  wholesalePrice: amount.nullable().optional().describe('Precio por pieza al mayoreo.'),
  wholesaleMinQty: z.number().int().min(1).max(100000).nullable().optional().describe('Piezas por lote de mayoreo.'),
  wholesaleUnit: text(30).nullable().optional().describe('Nombre del lote: Caja, Paquete, Docena…'),
  wholesaleDescription: text(1000).nullable().optional(),
  discountPercent: z.number().min(1).max(99).nullable().optional(),
  discountOnWholesale: z.boolean().optional(),
};
const NOT_FOR_CARDS = ['sku', 'wholesalePrice', 'wholesaleMinQty', 'wholesaleUnit', 'wholesaleDescription', 'discountPercent', 'discountOnWholesale'];

const variant = z.strictObject({
  id: z.uuid().optional().describe('Id de una variante existente; sin id se crea una nueva.'),
  name: text(100).optional(),
  price: amount.nullable().optional().describe('Sin precio usa el del producto. En suscripciones es obligatorio.'),
});

const INCLUDE = [{ model: db.ProductVariant }, { model: db.ProductImage }, { model: db.Category }];

export async function findProduct(store, productId) {
  const model = await db.Product.findOne({ where: { id: productId, vendorId: store.id }, include: INCLUDE });
  if (!model) throw new ToolError('not_found', 'Producto no encontrado.');
  return withSortedRelations(model.get({ plain: true }));
}

function serialize(ctx, product, visible) {
  return {
    productId: product.id,
    name: product.name,
    kind: product.kind,
    description: product.description,
    price: money(product.price),
    sku: product.sku,
    categoryId: product.categoryId,
    category: product.Category?.name || null,
    badge: product.badge,
    wholesale: product.wholesalePrice === null ? null : {
      price: money(product.wholesalePrice),
      minQuantity: product.wholesaleMinQty,
      unit: product.wholesaleUnit,
      description: product.wholesaleDescription,
    },
    discountPercent: product.discountPercent === null ? null : Number(product.discountPercent),
    discountOnWholesale: product.discountOnWholesale,
    visible: product.isActive,
    // Activo pero fuera del cupo de productos que la tienda pública muestra con su plan.
    hiddenByPlan: Boolean(product.isActive && visible && !visible.has(product.id)),
    position: product.position,
    photos: product.ProductImages.map((img, i) => ({ position: i + 1, url: publicUrl(ctx, img.path) })),
    variants: product.ProductVariants.map((v) => ({ variantId: v.id, name: v.name, price: money(v.price), photoUrl: publicUrl(ctx, v.imagePath) })),
  };
}

async function visibleSet(store, plan) {
  const ids = await visibleProductIds(store.id, plan);
  return ids ? new Set(ids) : null;
}

export async function productOutput(env, productId) {
  const [product, visible] = await Promise.all([findProduct(env.store, productId), visibleSet(env.store, env.storedPlan)]);
  return { product: serialize(env.ctx, product, visible) };
}

// El servicio omite en silencio lo que el plan no incluye; aquí se dice con claridad.
function assertPlanFields(plan, kind, args) {
  if (kind === KIND_CARD) {
    const wrong = NOT_FOR_CARDS.filter((f) => args[f] !== undefined);
    if (wrong.length) throw new ToolError('invalid_arguments', `Las suscripciones no admiten: ${wrong.join(', ')}.`);
  }
  if (plan.fullProductFeatures) return;
  const wrong = Object.keys(FULL_ONLY).filter((f) => args[f] !== undefined);
  if (kind !== KIND_CARD && args.variants !== undefined) wrong.push('variants');
  if (wrong.length) throw new ToolError('plan_limit', `El plan ${plan.label} no incluye: ${wrong.join(', ')}.`);
}

async function assertCategory(store, categoryId) {
  if (categoryId && !(await db.Category.count({ where: { id: categoryId, vendorId: store.id } }))) {
    throw new ToolError('not_found', 'Categoría no encontrada.');
  }
}

function assertVariantNames(kind, variants) {
  if (kind !== KIND_CARD && variants.some((v) => !v.name)) throw new ToolError('invalid_arguments', 'Cada variante necesita nombre.');
}

// Nada se borra: la lista enviada debe conservar todas las variantes actuales.
function mergeVariants(product, sent) {
  const current = new Map(product.ProductVariants.map((v) => [v.id, v]));
  const ids = sent.map((v) => v.id).filter(Boolean);
  if (ids.some((id) => !current.has(id))) throw new ToolError('not_found', 'Alguna variante no es de este producto.');
  if (new Set(ids).size !== ids.length) throw new ToolError('invalid_arguments', 'Hay variantes repetidas.');
  if (ids.length !== current.size) {
    throw new ToolError('deletion_not_allowed', 'Esa edición quitaría variantes. Incluye todas las actuales con su id; eliminar se hace a mano en el panel.');
  }
  return sent.map((v) => {
    const old = v.id && current.get(v.id);
    if (!old) return v;
    const price = v.price !== undefined ? v.price : old.price === null ? null : Number(old.price);
    // En suscripciones el nombre automático ("$100") sigue al nuevo monto.
    const automatic = product.kind === KIND_CARD && old.name === `$${Number(old.price)}`;
    return { id: v.id, name: v.name || (automatic ? '' : old.name), price };
  });
}

const commonFields = {
  description: text(5000).nullable().optional(),
  visible: z.boolean().optional().describe('false = oculto en la tienda.'),
  ...FULL_ONLY,
  variants: z.array(variant).max(50).optional(),
};

export const productTools = [
  {
    name: 'list_products',
    title: 'Lista de productos',
    description: 'Productos de la tienda en su orden, con búsqueda por nombre o SKU y páginas.',
    input: {
      search: text(100).optional(),
      categoryId: z.uuid().optional(),
      visibility: z.enum(['all', 'visible', 'hidden']).optional(),
      page: z.number().int().min(1).max(10000).optional(),
      pageSize: z.number().int().min(1).max(100).optional(),
    },
    async run(env, args) {
      const { store, ctx } = env;
      const page = args.page || 1;
      const size = args.pageSize || 30;
      const like = args.search && `%${args.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const { rows, count } = await db.Product.findAndCountAll({
        where: {
          vendorId: store.id,
          ...(args.categoryId && { categoryId: args.categoryId }),
          ...(args.visibility === 'visible' && { isActive: true }),
          ...(args.visibility === 'hidden' && { isActive: false }),
          ...(like && { [Op.or]: [{ name: { [Op.iLike]: like } }, { sku: { [Op.iLike]: like } }] }),
        },
        include: INCLUDE,
        distinct: true,
        order: [['position', 'ASC'], ['createdAt', 'DESC']],
        limit: size,
        offset: (page - 1) * size,
      });
      const visible = await visibleSet(store, env.storedPlan);
      return {
        products: rows.map((m) => serialize(ctx, withSortedRelations(m.get({ plain: true })), visible)),
        matching: count,
        page,
        hasMore: page * size < count,
      };
    },
  },
  {
    name: 'get_product',
    title: 'Detalle de un producto',
    input: { productId: z.uuid() },
    run: (env, args) => productOutput(env, args.productId),
  },
  {
    name: 'create_product',
    title: 'Crear producto',
    description: `Crea un producto. kind "card" es una suscripción o tarjeta prepago: 1 a ${CARD_MAX_VALUES} variantes con monto y sin price.`,
    write: true,
    creates: true,
    input: {
      name: text(255).min(1),
      price: amount.optional(),
      kind: z.enum(['product', 'card']).optional(),
      ...commonFields,
    },
    async run(env, args) {
      const { store, plan } = env;
      const kind = args.kind || 'product';
      assertPlanFields(plan, kind, args);
      if (kind !== KIND_CARD && args.price === undefined) throw new ToolError('invalid_arguments', 'Falta el precio.');
      if (kind === KIND_CARD && args.price !== undefined) throw new ToolError('invalid_arguments', 'En suscripciones el precio sale de las variantes.');
      if (args.variants?.some((v) => v.id)) throw new ToolError('invalid_arguments', 'Un producto nuevo no lleva ids de variantes.');
      if (args.variants) assertVariantNames(kind, args.variants);
      await assertCategory(store, args.categoryId);
      const { visible, ...fields } = args;
      const { product } = await createProduct(store.id, { ...fields, kind }, { plan });
      if (visible === false) await db.Product.update({ isActive: false }, { where: { id: product.id } });
      return { data: await productOutput(env, product.id), resourceId: product.id };
    },
    replay: (env, resourceId) => productOutput(env, resourceId),
  },
  {
    name: 'update_product',
    title: 'Editar producto',
    description: 'Edición parcial: solo cambia lo que envíes (null vacía un campo opcional). Si envías variants incluye todas las actuales con su id; no se pueden quitar. El tipo de producto no cambia.',
    write: true,
    input: { productId: z.uuid(), name: text(255).min(1).optional(), price: amount.optional(), ...commonFields },
    async run(env, args) {
      const { store, plan } = env;
      const { productId, visible, variants, ...changes } = args;
      const current = await findProduct(store, productId);
      assertPlanFields(plan, current.kind, args);
      if (current.kind === KIND_CARD && changes.price !== undefined) {
        throw new ToolError('invalid_arguments', 'En suscripciones el precio sale de las variantes.');
      }
      await assertCategory(store, changes.categoryId);
      const merged = variants === undefined ? undefined : mergeVariants(current, variants);
      if (merged && current.kind !== KIND_CARD) assertVariantNames(current.kind, merged);

      // El servicio reemplaza el producto completo: se parte de lo guardado.
      const saved = Object.fromEntries(['name', 'description', 'price', ...Object.keys(FULL_ONLY)].map((k) => [k, current[k]]));
      await updateProduct(store.id, productId, {
        ...saved,
        ...changes,
        ...(merged && { variants: merged }),
        ...(visible !== undefined && { isActive: visible }),
      }, { plan });
      return productOutput(env, productId);
    },
  },
  {
    name: 'duplicate_product',
    title: 'Duplicar producto',
    description: 'Copia un producto con sus fotos. La copia queda oculta.',
    write: true,
    creates: true,
    input: { productId: z.uuid() },
    async run(env, args) {
      await findProduct(env.store, args.productId);
      const copy = await duplicateProduct(env.store.id, args.productId, { plan: env.plan });
      return { data: await productOutput(env, copy.id), resourceId: copy.id };
    },
    replay: (env, resourceId) => productOutput(env, resourceId),
  },
  {
    name: 'reorder_products',
    title: 'Ordenar productos',
    description: 'Los productos indicados quedan primero, en ese orden; el resto conserva su orden detrás.',
    write: true,
    input: { productIds: z.array(z.uuid()).min(1).max(2000) },
    async run({ store }, { productIds }) {
      const rows = await db.Product.findAll({ where: { vendorId: store.id }, attributes: ['id', 'name'], order: [['position', 'ASC'], ['createdAt', 'DESC']] });
      const ids = [...new Set(productIds)];
      if (!ids.every((id) => rows.some((r) => r.id === id))) throw new ToolError('not_found', 'Alguno de los productos no es de esta tienda.');
      const order = [...ids, ...rows.map((r) => r.id).filter((id) => !ids.includes(id))];
      await reorderProducts(store.id, order);
      const names = new Map(rows.map((r) => [r.id, r.name]));
      return { order: order.map((id, i) => ({ position: i + 1, productId: id, name: names.get(id) })) };
    },
  },
];
