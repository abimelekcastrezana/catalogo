import fs from 'fs';
import path from 'path';
import { UniqueConstraintError } from 'sequelize';
import db from '@/db/index.js';
import productQueries from '@/db/queries/products.js';
import { uploadConfig } from '@/app/common/config.js';
import { getVendorPlan, productLimitError, descriptionLimitError, productFieldsForPlan } from '@/lib/plan-limits';
import { parseDiscountPercent } from '@/app/lib/pricing';
import { KIND_CARD, normalizeKind, normalizeCardValues, cardStartingPrice } from '@/app/lib/products';
import { ServiceError } from '@/lib/services/serviceError';

const SKU_TAKEN = 'SKU already exists for this vendor';

function removeUpload(relativePath) {
  if (!relativePath) return;
  const file = path.join(uploadConfig.basePath, relativePath.replace(/^\/uploads/, ''));
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

function requireNamePrice({ name, price }) {
  if (!name || price === undefined || price === null) throw new ServiceError(400, 'Missing fields');
  const normalized = Number(price);
  if (Number.isNaN(normalized) || normalized < 0) throw new ServiceError(400, 'Price must be a positive number');
}

function requireValidDiscount(body) {
  const { error } = parseDiscountPercent(body.discountPercent);
  if (error) throw new ServiceError(400, error);
}

// Variantes de un producto normal (solo planes con funciones completas).
function normalizeProductVariants(variants) {
  return variants.map((v) => ({ id: v.id || null, name: v.name, price: v.price ? Number(v.price) : null }));
}

// Devuelve el precio base y los valores ya validados de una suscripción.
function resolveCard(variants) {
  const { values, error } = normalizeCardValues(variants);
  if (error) throw new ServiceError(400, error);
  return { price: cardStartingPrice(values), values };
}

// `options.plan` permite imponer otro plan que el guardado (los agentes tratan un plan vencido como Free).
export async function createProduct(vendorId, body, options = {}) {
  const kind = normalizeKind(body.kind);
  const isCard = kind === KIND_CARD;
  let price = body.price;
  let variants = [];

  if (isCard) {
    if (!body.name) throw new ServiceError(400, 'Missing fields');
    const card = resolveCard(body.variants);
    price = card.price;
    variants = card.values;
  } else {
    requireNamePrice(body);
  }

  const plan = options.plan || (await getVendorPlan(vendorId));
  if (!plan) throw new ServiceError(404, 'Vendor not found');
  const limitError = await productLimitError(vendorId, plan);
  if (limitError) throw new ServiceError(403, limitError);
  const descriptionError = descriptionLimitError(plan, body.description);
  if (descriptionError) throw new ServiceError(400, descriptionError);

  if (!isCard && plan.fullProductFeatures) {
    requireValidDiscount(body);
    if (Array.isArray(body.variants)) variants = normalizeProductVariants(body.variants);
    const sku = body.sku ? body.sku.trim() : null;
    if (sku && (await productQueries.findSkuConflict(vendorId, sku))) throw new ServiceError(409, SKU_TAKEN);
  }

  try {
    return await db.sequelize.transaction(async (transaction) => {
      const product = await productQueries.create({
        vendorId,
        position: await productQueries.nextPosition(vendorId, { transaction }),
        ...productFieldsForPlan(plan, { ...body, price }, kind),
      }, { transaction });
      const created = await productQueries.createVariants(product.id, variants, { transaction });
      return { product: product.get({ plain: true }), variants: created.map((v) => v.get({ plain: true })) };
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw new ServiceError(409, SKU_TAKEN);
    throw error;
  }
}

export async function updateProduct(vendorId, productId, body, options = {}) {
  const product = await productQueries.findByVendor(vendorId, productId);
  if (!product) throw new ServiceError(404, 'Product not found');
  const kind = product.kind; // el tipo no cambia después de crear
  const isCard = kind === KIND_CARD;

  const plan = options.plan || (await getVendorPlan(vendorId));
  // Solo se valida si cambió, para no bloquear productos creados en un plan anterior.
  const descriptionError = body.description !== product.description && descriptionLimitError(plan, body.description);
  if (descriptionError) throw new ServiceError(400, descriptionError);

  let price = body.price;
  let variants = null; // null = no tocar las variantes
  if (isCard && body.variants !== undefined) {
    if (!body.name) throw new ServiceError(400, 'Missing fields');
    const card = resolveCard(body.variants);
    price = card.price;
    variants = card.values;
  } else {
    requireNamePrice(body);
  }
  if (!isCard && plan.fullProductFeatures) {
    requireValidDiscount(body);
    if (Array.isArray(body.variants)) variants = normalizeProductVariants(body.variants);
    const sku = body.sku ? body.sku.trim() : null;
    if (sku && sku !== product.sku && (await productQueries.findSkuConflict(vendorId, sku))) {
      throw new ServiceError(409, SKU_TAKEN);
    }
  }

  const { saved, removed } = await db.sequelize.transaction(async (transaction) => {
    await product.update({
      ...productFieldsForPlan(plan, { ...body, price }, kind),
      isActive: typeof body.isActive === 'boolean' ? body.isActive : product.isActive,
    }, { transaction });
    return variants
      ? productQueries.syncVariants(productId, variants, { transaction })
      : { saved: [], removed: [] };
  });
  removed.forEach((v) => removeUpload(v.imagePath));

  return { product: product.get({ plain: true }), variants: saved.map((v) => v.get({ plain: true })) };
}

export async function duplicateProduct(vendorId, productId, options = {}) {
  const original = await db.Product.findOne({
    where: { id: productId, vendorId },
    include: [
      { model: db.ProductImage, order: [['position', 'ASC']] },
      { model: db.ProductVariant },
    ],
  });
  if (!original) throw new ServiceError(404, 'Product not found');

  const limitError = await productLimitError(vendorId, options.plan || (await getVendorPlan(vendorId)));
  if (limitError) throw new ServiceError(403, limitError);

  const copyId = await db.sequelize.transaction(async (transaction) => {
    const copy = await db.Product.create({
      vendorId,
      categoryId: original.categoryId || null,
      kind: original.kind,
      name: `${original.name} (copia)`,
      sku: null,
      description: original.description,
      price: original.price,
      badge: original.badge || null,
      wholesalePrice: original.wholesalePrice,
      wholesaleMinQty: original.wholesaleMinQty,
      wholesaleUnit: original.wholesaleUnit,
      wholesaleDescription: original.wholesaleDescription,
      discountPercent: original.discountPercent,
      discountOnWholesale: original.discountOnWholesale,
      isActive: false,
      position: original.position,
    }, { transaction });

    // Los valores de una suscripción se copian; las fotos de variantes no (apuntarían al mismo archivo).
    const variants = [...(original.ProductVariants || [])].sort((a, b) => a.position - b.position);
    await productQueries.createVariants(copy.id, variants.map((v) => ({ name: v.name, price: v.price })), { transaction });

    for (const img of original.ProductImages || []) {
      const ext = path.extname(img.path);
      const newFilename = `${Date.now()}-${img.position}${ext}`;
      const srcPath = path.join(uploadConfig.basePath, img.path.replace('/uploads', ''));
      const destDir = path.join(uploadConfig.basePath, 'products', copy.id);
      if (fs.existsSync(srcPath)) {
        fs.mkdirSync(destDir, { recursive: true });
        fs.copyFileSync(srcPath, path.join(destDir, newFilename));
        await db.ProductImage.create({ productId: copy.id, path: `/uploads/products/${copy.id}/${newFilename}`, position: img.position }, { transaction });
      }
    }
    return copy.id;
  });

  const copy = await db.Product.findByPk(copyId, {
    include: [{ model: db.ProductImage, order: [['position', 'ASC']] }],
  });
  return copy.get({ plain: true });
}

// Pone los productos en el orden de `ids` (todos deben ser de la tienda).
export async function reorderProducts(vendorId, ids) {
  if (!Array.isArray(ids) || ids.length === 0) throw new ServiceError(400, 'Missing or invalid ids array');
  const products = await db.Product.findAll({ where: { vendorId }, attributes: ['id'] });
  const own = new Set(products.map((p) => p.id));
  if (!ids.every((id) => own.has(id))) throw new ServiceError(400, 'Invalid product id');
  for (let i = 0; i < ids.length; i++) {
    await db.Product.update({ position: i }, { where: { id: ids[i] } });
  }
}
