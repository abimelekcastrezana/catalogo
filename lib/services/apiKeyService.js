import crypto from 'crypto';
import db from '@/db/index.js';
import { ServiceError } from './serviceError';

export const KEY_PREFIX = 'tt_live_';
export const MAX_ACTIVE_VENDOR_KEYS = 5;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const serialize = (k) => ({
  id: k.id, name: k.name, prefix: k.prefix, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt, revokedAt: k.revokedAt,
});

// De quién son las keys que ve este usuario: las de su tienda, o sus keys de admin.
// El rol se lee de la BD: el de la sesión puede estar desactualizado.
async function ownerOf(userId) {
  const user = userId ? await db.User.findByPk(userId) : null;
  if (!user) throw new ServiceError(401, 'Unauthorized');
  if (user.role === 'admin') return { user, where: { userId: user.id, vendorId: null } };
  if (!user.vendorId) throw new ServiceError(403, 'Forbidden');
  return { user, where: { vendorId: user.vendorId } };
}

export async function listApiKeys(userId) {
  const { where } = await ownerOf(userId);
  const keys = await db.ApiKey.findAll({ where, order: [['createdAt', 'DESC']] });
  return keys.map(serialize);
}

// Devuelve la key completa UNA sola vez; solo se guarda su hash.
export async function createApiKey(userId, rawName) {
  const { user, where } = await ownerOf(userId);
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, 60) : '';
  if (!name) throw new ServiceError(400, 'Ponle un nombre a la key.');
  const secret = KEY_PREFIX + crypto.randomBytes(32).toString('base64url');

  const record = await db.sequelize.transaction(async (transaction) => {
    if (user.role !== 'admin') {
      await db.sequelize.query('SELECT pg_advisory_xact_lock(:ns, hashtext(:id))', {
        replacements: { ns: 7302, id: user.vendorId }, transaction,
      });
      const active = await db.ApiKey.count({ where: { ...where, revokedAt: null }, transaction });
      if (active >= MAX_ACTIVE_VENDOR_KEYS) {
        throw new ServiceError(409, `Puedes tener hasta ${MAX_ACTIVE_VENDOR_KEYS} keys activas. Revoca una para crear otra.`);
      }
    }
    return db.ApiKey.create({
      userId: user.id,
      vendorId: user.role === 'admin' ? null : user.vendorId,
      name,
      prefix: secret.slice(0, KEY_PREFIX.length + 6),
      hash: sha256(secret),
    }, { transaction });
  });

  return { key: serialize(record), secret };
}

export async function revokeApiKey(userId, keyId) {
  const { where } = await ownerOf(userId);
  const key = await db.ApiKey.findOne({ where: { ...where, id: keyId } });
  if (!key) throw new ServiceError(404, 'Key no encontrada.');
  if (!key.revokedAt) await key.update({ revokedAt: new Date() });
  return serialize(key);
}

// ¿Sigue sirviendo? No si está revocada, el admin perdió el rol, el usuario ya no es de esa tienda
// o la tienda está desactivada o borrada.
export async function isKeyUsable(key) {
  if (!key || key.revokedAt) return false;
  const user = await db.User.findByPk(key.userId);
  if (!user) return false;
  if (key.vendorId === null) return user.role === 'admin';
  return user.vendorId === key.vendorId && (await db.Vendor.count({ where: { id: key.vendorId, isActive: true } })) > 0;
}

export async function authenticateApiKey(secret) {
  if (typeof secret !== 'string' || !secret.startsWith(KEY_PREFIX) || secret.length > 100) return null;
  const key = await db.ApiKey.findOne({ where: { hash: sha256(secret) } });
  if (!(await isKeyUsable(key))) return null;
  // Como máximo una escritura por minuto.
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60000) await key.update({ lastUsedAt: new Date() });
  return key;
}
