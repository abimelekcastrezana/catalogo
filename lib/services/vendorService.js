import { Op } from 'sequelize';
import bcrypt from 'bcrypt';
import db from '@/db/index.js';
import { isReservedSlug, RESERVED_SLUG_ERROR } from '@/app/lib/reserved-slugs';
import { DEFAULT_COUNTRY, isCountryCode } from '@/app/lib/countries';
import { PLAN_KEYS, DEFAULT_PLAN, isValidDateOnly, resolvePlanExpiry } from '@/app/lib/plans';
import { ServiceError } from './serviceError';

// Datos que el vendedor edita en "Perfil" (reemplazo completo, como lo envía el formulario).
export async function updateStoreConfig(vendorId, body) {
  const { name, slug, whatsappPhone, slogan, country, state, city, isOnline } = body;
  if (!name || !slug || !whatsappPhone) throw new ServiceError(400, 'Missing fields');
  if (country !== undefined && !isCountryCode(country)) throw new ServiceError(400, 'País inválido');
  if (isReservedSlug(slug)) throw new ServiceError(400, RESERVED_SLUG_ERROR);

  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) throw new ServiceError(404, 'Vendor not found');
  if (await db.Vendor.findOne({ where: { slug, id: { [Op.ne]: vendorId } } })) {
    throw new ServiceError(409, 'Slug already in use');
  }

  const data = { name, slug, whatsappPhone, slogan, state: state || null, city: city || null };
  if (country) data.country = country;
  if (typeof isOnline === 'boolean') data.isOnline = isOnline;
  await vendor.update(data);
  return vendor.get({ plain: true });
}

// Alta de una tienda con su usuario vendedor (panel de admin y agentes con key de admin).
export async function createStore(body) {
  const { name, slug, whatsappPhone, slogan, tag1, tag2, email, password, plan = DEFAULT_PLAN, planExpiresAt, country = DEFAULT_COUNTRY } = body;

  if (!name || !slug || !whatsappPhone || !email || !password) throw new ServiceError(400, 'Missing required fields');
  if (!isCountryCode(country)) throw new ServiceError(400, 'País inválido');
  if (!PLAN_KEYS.includes(plan)) throw new ServiceError(400, 'Plan inválido');
  if (planExpiresAt && !isValidDateOnly(planExpiresAt)) throw new ServiceError(400, 'Fecha de vencimiento inválida');
  if (!/^[A-Za-z0-9-]+$/.test(slug)) throw new ServiceError(400, 'Slug inválido. Solo letras, números y guiones.');
  if (isReservedSlug(slug)) throw new ServiceError(400, RESERVED_SLUG_ERROR);
  if (await db.Vendor.findOne({ where: { slug } })) throw new ServiceError(409, 'Vendor slug already exists');
  if (await db.User.findOne({ where: { email } })) throw new ServiceError(409, 'Email already exists');

  return db.sequelize.transaction(async (transaction) => {
    const vendor = await db.Vendor.create({ name, slug, whatsappPhone, country, slogan, tag1, tag2, plan, planExpiresAt: resolvePlanExpiry(plan, planExpiresAt), isActive: true }, { transaction });
    const hashed = await bcrypt.hash(password, 10);
    const user = await db.User.create({ email, password: hashed, vendorId: vendor.id, role: 'vendor' }, { transaction });
    return { vendor, user };
  });
}
