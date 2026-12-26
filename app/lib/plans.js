// Planes de suscripción de TiendaTap. Se usa en servidor (validación) y en cliente (formularios).
// null = sin límite.
export const PLANS = {
  free: {
    key: 'free',
    priceMxn: 0,
    billingMonths: null,
    label: 'Free',
    maxProducts: 10,
    maxCategories: 0,
    // Free solo permite fotos, nombre, descripción corta y precio.
    fullProductFeatures: false,
    maxDescriptionLength: 100,
    // Tablero de pedidos en el panel del vendedor.
    orders: false,
    // Mensajes con Tapi por semana (lunes a domingo, hora de México).
    tapiWeekly: 60,
  },
  go: {
    key: 'go',
    priceMxn: 79, // mensual
    billingMonths: 1,
    label: 'Go',
    maxProducts: null,
    maxCategories: null,
    fullProductFeatures: true,
    maxDescriptionLength: null,
    orders: true,
    tapiWeekly: 400,
  },
  // Ya no se vende: solo lo conservan las tiendas que existían antes de los planes (hasta 2027-10-12).
  max: {
    key: 'max',
    priceMxn: 799, // anual
    billingMonths: 12,
    label: 'Max',
    maxProducts: null,
    maxCategories: null,
    fullProductFeatures: true,
    maxDescriptionLength: null,
    orders: true,
    tapiWeekly: 400,
    legacy: true,
  },
};

// Video de tu tienda (pago único, se pide por WhatsApp): la tienda la arma el vendedor con Tapi y
// nosotros le hacemos un video vertical para redes con sus productos, fotos y precios reales.
// Incluye meses de Go de regalo. Por ahora el video se hace a mano; a futuro, automático.
export const VIDEO_PACK = { priceMxn: 299, videos: 1, goMonths: 1 };
const videoWord = VIDEO_PACK.videos === 1 ? '1 video' : `${VIDEO_PACK.videos} videos`;
const goGift = VIDEO_PACK.goMonths === 1 ? '1 mes' : `${VIDEO_PACK.goMonths} meses`;
// "1 video vertical de tu tienda para tus redes y 1 mes de Plan Go de regalo"
export const VIDEO_PACK_SUMMARY = `${videoWord} vertical de tu tienda para tus redes y ${goGift} de Plan Go de regalo`;

// Periodo de armado: en sus primeras semanas, cualquier tienda tiene mensajes de sobra con Tapi para
// dejar su tienda completa (productos, fotos, logo, frase y giro), sin importar el plan.
export const TAPI_SETUP_DAYS = 14;
export const TAPI_SETUP_WEEKLY = 200;

export const PLAN_KEYS = Object.keys(PLANS);
export const DEFAULT_PLAN = 'free';

export function getPlan(key) {
  return PLANS[key] || PLANS[DEFAULT_PLAN];
}

// Los planes de pago vencen (Go cada mes, Max cada año); Free no.
export function planExpires(key) {
  return getPlan(key).billingMonths !== null;
}

// Hoy + un periodo del plan, como YYYY-MM-DD (fecha local). Si el mes destino no tiene ese día
// (31 ene + 1 mes) queda en su último día.
export function defaultPlanExpiry(key, from = new Date()) {
  const months = getPlan(key).billingMonths || 0;
  const d = new Date(from.getFullYear(), from.getMonth() + months, 1);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(from.getDate(), lastDay));
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Vencimiento a guardar: Free → null; si se envió una fecha, esa; si no, la actual o un periodo
// desde hoy. `current` solo debe pasarse si el plan no cambió.
export function resolvePlanExpiry(planKey, requested, current = null) {
  if (!planExpires(planKey)) return null;
  return requested || current || defaultPlanExpiry(planKey);
}

// YYYY-MM-DD que exista en el calendario (rechaza 2027-02-31, que Date convertiría en marzo).
export function isValidDateOnly(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

// "12 oct 2027"
export function formatPlanExpiry(value) {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isAtLimit(limit, count) {
  return limit !== null && count >= limit;
}

export function productLimitMessage(plan) {
  return `Tu plan ${plan.label} permite hasta ${plan.maxProducts} productos.`;
}

export function categoryLimitMessage(plan) {
  return plan.maxCategories === 0
    ? `Tu plan ${plan.label} no incluye categorías.`
    : `Tu plan ${plan.label} permite hasta ${plan.maxCategories} categorías.`;
}

export function descriptionTooLong(plan, description) {
  return plan.maxDescriptionLength !== null && (description || '').length > plan.maxDescriptionLength;
}

// Categorías que la tienda pública muestra: las primeras N según su orden (vienen ordenadas).
export function visibleCategories(plan, categories) {
  return plan.maxCategories === null ? categories : categories.slice(0, plan.maxCategories);
}

// Quita del producto lo que el plan no muestra en la tienda pública. Los datos siguen en la BD
// (si el vendor sube de plan, reaparecen).
export function productForPublicPlan(plan, product) {
  if (plan.fullProductFeatures) return product;
  const description = product.description || '';
  return {
    ...product,
    description: description.length > plan.maxDescriptionLength
      ? `${description.slice(0, plan.maxDescriptionLength)}…`
      : description,
    categoryId: null,
    Category: null,
    badge: null,
    wholesalePrice: null,
    wholesaleMinQty: null,
    wholesaleUnit: null,
    discountPercent: null,
    discountOnWholesale: false,
    wholesaleDescription: null,
    // Los valores de una suscripción son el producto mismo: no se ocultan en Free.
    ProductVariants: product.kind === 'card' ? product.ProductVariants : [],
  };
}
