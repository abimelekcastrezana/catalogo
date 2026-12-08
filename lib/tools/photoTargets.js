// A dónde va una foto: la misma validación y guardado para las herramientas y el link de subida.
import db from '@/db/index.js';
import { saveProductImage, saveVariantImage, saveLogo } from '@/lib/services/photoService';
import { KIND_CARD } from '@/app/lib/products';
import { ToolError } from './errors';

const MAX_PHOTOS = 2;

// Comprueba que el destino exista en la tienda y admita la foto. Devuelve cómo guardarla.
export async function preparePhoto(store, plan, { target, productId, variantId, position }) {
  if (target === 'logo') {
    return { label: `Logo de ${store.name}`, save: (file) => saveLogo(store, file) };
  }

  const product = productId && (await db.Product.findOne({ where: { id: productId, vendorId: store.id } }));
  if (!product) throw new ToolError('not_found', 'Producto no encontrado.');

  if (target === 'variant') {
    const variant = variantId && (await db.ProductVariant.findOne({ where: { id: variantId, productId } }));
    if (!variant) throw new ToolError('not_found', 'Variante no encontrada.');
    if (!plan.fullProductFeatures && product.kind !== KIND_CARD) {
      throw new ToolError('plan_limit', `El plan ${plan.label} no incluye variantes.`);
    }
    return { label: `${product.name} · ${variant.name}`, save: (file) => saveVariantImage(variant, file) };
  }

  const images = await db.ProductImage.findAll({ where: { productId }, order: [['position', 'ASC']] });
  const replace = position ? images[position - 1] : null;
  if (!replace && images.length >= MAX_PHOTOS) {
    throw new ToolError('photo_limit', `Máximo ${MAX_PHOTOS} fotos por producto. Indica position (1 o 2) para reemplazar una.`);
  }
  return {
    label: product.name,
    save: (file) => saveProductImage(productId, file, {
      position: replace ? replace.position : Math.max(0, ...images.map((i) => i.position)) + 1,
      replace,
      name: `image_${Date.now()}_0`,
    }),
  };
}
