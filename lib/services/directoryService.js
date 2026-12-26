import { QueryTypes } from 'sequelize';
import db from '@/db/index.js';
import { getPlan } from '@/app/lib/plans';
import { applyDiscount } from '@/app/lib/pricing';
import { HIDDEN_SLUGS } from '@/app/lib/site';

// Datos extra del directorio de la home (lo que no sale de la tabla vendors).

// Primera foto de producto de la tienda (para usarla de portada) o null si ninguno tiene foto.
// Va en ORDER BY: las tiendas con fotos se ven mejor y salen antes.
export const HAS_PHOTO_SQL = `EXISTS (
  SELECT 1 FROM products p JOIN product_images pi ON pi."productId" = p.id
  WHERE p."vendorId" = "Vendor".id AND p."isActive"
)`;

// Por tienda: portada (primera foto de su primer producto con foto) y cuántos productos se ven.
// El conteo respeta el tope del plan, igual que la tienda pública.
export async function directoryExtras(vendors) {
  if (vendors.length === 0) return {};
  const rows = await db.sequelize.query(`
    SELECT p."vendorId" AS id,
      COUNT(*) AS products,
      (ARRAY_AGG(pi.path ORDER BY p.position ASC NULLS LAST, p."createdAt" DESC) FILTER (WHERE pi.path IS NOT NULL))[1] AS cover
    FROM products p
    LEFT JOIN LATERAL (
      SELECT path FROM product_images WHERE "productId" = p.id ORDER BY position ASC LIMIT 1
    ) pi ON true
    WHERE p."vendorId" IN (:ids) AND p."isActive"
    GROUP BY p."vendorId"
  `, { replacements: { ids: vendors.map((v) => v.id) }, type: QueryTypes.SELECT });

  const planOf = new Map(vendors.map((v) => [v.id, getPlan(v.plan)]));
  return Object.fromEntries(rows.map((r) => {
    const max = planOf.get(r.id)?.maxProducts;
    const count = Number(r.products);
    return [r.id, { cover: r.cover, products: max ? Math.min(count, max) : count }];
  }));
}

// Una tienda real para la portada. Va primero FEATURED_SLUG (elegida a mano); si no está en línea o le
// faltan productos, de las que tienen más productos con foto (sin demos ni ocultas) cambia cada día
// entre las 3 primeras. Solo cuentan productos con foto y precio mayor a 0: un "$0.00" en la portada
// se ve a tienda sin terminar. Devuelve null si ninguna tiene al menos 4 productos así.
const FEATURED_SLUG = 'carnitas-vecino';
const FEATURED_POOL = 3;
const FEATURED_PRODUCTS = 4;

export async function featuredStore(now = new Date()) {
  const candidates = await db.sequelize.query(`
    SELECT v.id, v.name, v.slug, v."logoUrl", v.plan, COUNT(DISTINCT p.id) AS n
    FROM vendors v
    JOIN products p ON p."vendorId" = v.id AND p."isActive" AND COALESCE(p.kind, 'product') <> 'card'
      AND p.price > 0
    JOIN product_images pi ON pi."productId" = p.id
    WHERE v."isActive" AND v."isOnline" AND v.slug NOT IN (:hidden) AND v.name NOT ILIKE '%demo%'
    GROUP BY v.id
    HAVING COUNT(DISTINCT p.id) >= :min
    ORDER BY (v.slug = :featured) DESC, n DESC, v."createdAt" ASC
    LIMIT :pool
  `, { replacements: { hidden: HIDDEN_SLUGS, min: FEATURED_PRODUCTS, pool: FEATURED_POOL, featured: FEATURED_SLUG }, type: QueryTypes.SELECT });
  if (candidates.length === 0) return null;

  const pinned = candidates.find((c) => c.slug === FEATURED_SLUG);
  const day = Math.floor(now.getTime() / 86400000);
  const store = pinned || candidates[day % candidates.length];
  const full = getPlan(store.plan).fullProductFeatures;
  const products = await db.sequelize.query(`
    SELECT p.id, p.name, p.price, p."discountPercent",
      (SELECT path FROM product_images WHERE "productId" = p.id ORDER BY position ASC LIMIT 1) AS image
    FROM products p
    WHERE p."vendorId" = :id AND p."isActive" AND COALESCE(p.kind, 'product') <> 'card' AND p.price > 0
      AND EXISTS (SELECT 1 FROM product_images WHERE "productId" = p.id)
    ORDER BY p.position ASC NULLS LAST, p."createdAt" DESC
    LIMIT :limit
  `, { replacements: { id: store.id, limit: FEATURED_PRODUCTS }, type: QueryTypes.SELECT });

  return {
    name: store.name,
    slug: store.slug,
    logoUrl: store.logoUrl,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      // Free no muestra descuentos en la tienda: aquí tampoco.
      price: full && p.discountPercent ? applyDiscount(Number(p.price), p.discountPercent) : Number(p.price),
      image: p.image,
    })),
  };
}
