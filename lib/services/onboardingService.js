import db from '@/db/index.js';
import { getPlan } from '@/app/lib/plans';
import { ServiceError } from './serviceError';

// Primeros pasos de una tienda nueva (solo las que se registraron solas arrancan en 'pending').
// Estados: NULL (no aplica: tiendas del admin y anteriores), 'pending' (aún no elige cómo armarla),
// 'manual' / 'assistant' (eligió; ve la lista), 'completed', 'dismissed' (la ocultó).
export const ACTIVE_STATUSES = ['pending', 'manual', 'assistant'];
export const PRODUCT_GOAL = 3;

// Pasos calculados con los datos reales: nada se marca "a mano" salvo compartir.
export async function onboardingSteps(vendor) {
  const plan = getPlan(vendor.plan);
  const [products, withPhoto, categories] = await Promise.all([
    db.Product.count({ where: { vendorId: vendor.id } }),
    // Productos con al menos una foto: un producto sin foto casi no vende.
    db.Product.count({ where: { vendorId: vendor.id }, include: [{ model: db.ProductImage, required: true, attributes: [] }], distinct: true, col: 'id' }),
    plan.maxCategories === 0 ? 0 : db.Category.count({ where: { vendorId: vendor.id } }),
  ]);
  // En orden: primero lo que hace que la tienda se vea (productos con foto), luego lo demás.
  const steps = [
    { key: 'logo', label: 'Sube tu logo', done: Boolean(vendor.logoUrl), href: '/dashboard/profile' },
    { key: 'products', label: `Agrega ${PRODUCT_GOAL} productos con foto`, done: withPhoto >= PRODUCT_GOAL, progress: Math.min(withPhoto, PRODUCT_GOAL), goal: PRODUCT_GOAL, action: 'new-product' },
    { key: 'slogan', label: 'Cuenta qué vendes en una frase', done: Boolean(vendor.slogan?.trim()), href: '/dashboard/profile' },
    // Con el giro la tienda aparece en su filtro del directorio de la home.
    { key: 'businessType', label: 'Elige el giro de tu negocio', done: Boolean(vendor.businessType), href: '/dashboard/profile' },
    ...(plan.maxCategories === 0 ? [] : [{ key: 'categories', label: 'Crea tus categorías', done: categories > 0, href: '/dashboard/categories' }]),
    { key: 'share', label: 'Comparte tu tienda', done: false, action: 'share' },
  ];
  return { steps, products, withPhoto };
}

const TRANSITIONS = {
  // Elegir cómo armarla (o cambiar de opinión mientras siga activa).
  manual: (v) => ACTIVE_STATUSES.includes(v.onboardingStatus),
  assistant: (v) => ACTIVE_STATUSES.includes(v.onboardingStatus),
  dismissed: (v) => ACTIVE_STATUSES.includes(v.onboardingStatus),
  completed: (v) => ACTIVE_STATUSES.includes(v.onboardingStatus),
  // Volver a ver la lista desde Perfil (para cualquier tienda que la quiera, incluso del admin).
  manual_restart: () => true,
};

export async function setOnboardingStatus(vendorId, next) {
  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) throw new ServiceError(404, 'Vendor not found');
  const rule = TRANSITIONS[next];
  if (!rule) throw new ServiceError(400, 'Estado inválido');
  if (!rule(vendor)) return { status: vendor.onboardingStatus };
  const status = next === 'manual_restart' ? 'manual' : next;
  await vendor.update({
    onboardingStatus: status,
    onboardingCompletedAt: status === 'completed' ? new Date() : vendor.onboardingCompletedAt,
  });
  return { status };
}
