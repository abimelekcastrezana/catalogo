// Guardado de fotos ya autorizadas: lo usan las rutas del panel y las herramientas de agentes.
import db from '@/db/index.js';
import { removeImage, storeImage } from './imageService';

// Guarda una foto de producto. `replacePosition` reemplaza la que está en esa posición.
export async function saveProductImage(productId, file, { position, replace = null, name }) {
  const stored = await storeImage(file, { dir: `products/${productId}`, name });
  if (replace) {
    await removeImage(replace.path);
    await db.ProductImage.destroy({ where: { id: replace.id } });
  }
  await db.ProductImage.create({ productId, path: stored.path, position });
  return stored;
}

// Reemplaza la foto de una variante.
export async function saveVariantImage(variant, file) {
  const stored = await storeImage(file, {
    dir: `products/${variant.productId}/variants/${variant.id}`,
    name: `variant_${Date.now()}`,
    withThumb: false,
  });
  const previous = variant.imagePath;
  await variant.update({ imagePath: stored.path });
  await removeImage(previous);
  return stored;
}

export async function saveLogo(vendor, file) {
  const stored = await storeImage(file, { dir: `vendors/${vendor.id}`, name: `logo_${Date.now()}`, preset: 'logo' });
  if (vendor.logoUrl && vendor.logoUrl.startsWith('/uploads')) await removeImage(vendor.logoUrl);
  vendor.logoUrl = stored.path;
  await vendor.save();
  return stored;
}
