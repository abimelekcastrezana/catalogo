import { Op } from 'sequelize';
import bcrypt from 'bcrypt';
import db from '@/db/index.js';
import { isReservedSlug, RESERVED_SLUG_ERROR } from '@/app/lib/reserved-slugs';
import { DEFAULT_COUNTRY, isCountryCode } from '@/app/lib/countries';
import { isBusinessType } from '@/app/lib/business-types';
import { PLAN_KEYS, DEFAULT_PLAN, isValidDateOnly, resolvePlanExpiry } from '@/app/lib/plans';
import { ServiceError } from './serviceError';

// Datos que el vendedor edita en "Perfil" (reemplazo completo, como lo envía el formulario).
export async function updateStoreConfig(vendorId, body) {
  const { name, slug, whatsappPhone, slogan, country, state, city, isOnline, businessType } = body;
  if (!name || !slug || !whatsappPhone) throw new ServiceError(400, 'Missing fields');
  if (!validBusinessType(businessType)) throw new ServiceError(400, 'Giro inválido');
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
  // Opcional: quien no lo manda (p. ej. un agente que solo cambia el nombre) no lo borra.
  if (businessType !== undefined) data.businessType = businessType || null;
  await vendor.update(data);
  return vendor.get({ plain: true });
}

// Giro: vacío/ausente o una clave de la lista cerrada.
function validBusinessType(value) {
  return value === undefined || value === null || value === '' || isBusinessType(value);
}

const CREATION_SOURCES = ['self', 'admin', 'agent'];

// Alta de una tienda con su usuario vendedor. Es el único motor de creación: lo usan el panel de
// admin, los agentes con key de admin y el registro público. `source` dice quién la creó y NUNCA
// sale del body (el registro público no puede hacerse pasar por admin ni elegir plan).
//   - 'admin' / 'agent': la tienda queda lista, sin primeros pasos; el correo no se exige verificado.
//   - 'self': registro público; arranca los primeros pasos y pide verificar el correo.
export async function createStore(body, { source = 'admin' } = {}) {
  const { name, slug, whatsappPhone, slogan, tag1, tag2, businessType, password, plan = DEFAULT_PLAN, planExpiresAt, country = DEFAULT_COUNTRY } = body;
  const email = typeof body.email === 'string' ? body.email.trim() : body.email;

  if (!CREATION_SOURCES.includes(source)) throw new ServiceError(500, 'Origen de tienda inválido');
  if (!name || !slug || !whatsappPhone || !email || !password) throw new ServiceError(400, 'Missing required fields');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ServiceError(400, 'Correo inválido');
  if (!isCountryCode(country)) throw new ServiceError(400, 'País inválido');
  if (!validBusinessType(businessType)) throw new ServiceError(400, 'Giro inválido');
  if (!PLAN_KEYS.includes(plan)) throw new ServiceError(400, 'Plan inválido');
  if (planExpiresAt && !isValidDateOnly(planExpiresAt)) throw new ServiceError(400, 'Fecha de vencimiento inválida');
  if (!/^[A-Za-z0-9-]+$/.test(slug)) throw new ServiceError(400, 'Slug inválido. Solo letras, números y guiones.');
  if (isReservedSlug(slug)) throw new ServiceError(400, RESERVED_SLUG_ERROR);
  if (await db.Vendor.findOne({ where: { slug } })) throw new ServiceError(409, 'Vendor slug already exists');
  // Sin importar mayúsculas: Juan@x.com y juan@x.com son el mismo buzón.
  if (await db.User.findOne({ where: db.sequelize.where(db.sequelize.fn('lower', db.sequelize.col('email')), email.toLowerCase()) })) {
    throw new ServiceError(409, 'Email already exists');
  }

  const selfService = source === 'self';
  try {
    return await db.sequelize.transaction(async (transaction) => {
      const vendor = await db.Vendor.create({
        name, slug, whatsappPhone, country, slogan, tag1, tag2, businessType: businessType || null, plan,
        planExpiresAt: resolvePlanExpiry(plan, planExpiresAt),
        isActive: true,
        creationSource: source,
        onboardingStatus: selfService ? 'pending' : null,
      }, { transaction });
      const hashed = await bcrypt.hash(password, 10);
      const user = await db.User.create({ email, password: hashed, vendorId: vendor.id, role: 'vendor' }, { transaction });
      return { vendor, user };
    });
  } catch (error) {
    // Dos altas simultáneas con el mismo slug o correo: la base de datos frena la segunda.
    if (error?.name === 'SequelizeUniqueConstraintError') {
      const field = Object.keys(error.fields || {})[0] || '';
      throw new ServiceError(409, field.includes('email') ? 'Email already exists' : 'Vendor slug already exists');
    }
    if (error?.name === 'SequelizeValidationError') {
      throw new ServiceError(400, error.errors?.[0]?.message || 'Datos inválidos');
    }
    throw error;
  }
}
