// Links temporales de un solo uso para subir una foto desde el celular.
import crypto from 'crypto';
import { Op } from 'sequelize';
import db from '@/db/index.js';
import { MAX_UPLOAD_BYTES } from '@/app/lib/images';
import { isKeyUsable } from '@/lib/services/apiKeyService';
import { preparePhoto } from './photoTargets';
import { effectivePlan } from './plan';
import { ToolError } from './errors';
import { audit } from './audit';
import { refreshStore } from './refresh';

export const UPLOAD_LINK_MINUTES = 15;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const gone = () => new ToolError('link_expired', 'Este enlace ya se usó o venció. Pide uno nuevo.');

export async function createUploadLink(ctx, store, target) {
  const token = crypto.randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + UPLOAD_LINK_MINUTES * 60000);
  await db.ApiUploadLink.create({
    hash: sha256(token), vendorId: store.id, apiKeyId: ctx.actor.apiKeyId || null, userId: ctx.actor.userId || null, target, expiresAt,
  });
  return {
    url: `${ctx.baseUrl}/subir-foto/${token}`,
    // Para agentes que tienen el archivo y pueden enviarlo ellos mismos.
    directUpload: {
      method: 'POST',
      url: `${ctx.baseUrl}/api/upload-link/${token}`,
      contentType: 'multipart/form-data',
      fileField: 'image',
      maxBytes: MAX_UPLOAD_BYTES,
      formats: ['JPG', 'PNG', 'WebP', 'AVIF'],
    },
    expiresInMinutes: UPLOAD_LINK_MINUTES,
  };
}

// El link deja de servir si la key que lo creó deja de servir.
async function load(token) {
  const link = typeof token === 'string' && token.length <= 64
    ? await db.ApiUploadLink.findOne({ where: { hash: sha256(token), usedAt: null, expiresAt: { [Op.gt]: new Date() } } })
    : null;
  if (!link) throw gone();
  if (link.apiKeyId && !(await isKeyUsable(await db.ApiKey.findByPk(link.apiKeyId)))) throw gone();
  const store = await db.Vendor.findByPk(link.vendorId);
  if (!store) throw gone();
  const prepared = await preparePhoto(store, effectivePlan(store).plan, link.target);
  return { link, store, prepared };
}

export async function describeUploadLink(token) {
  const { store, prepared } = await load(token);
  return { storeName: store.name, label: prepared.label };
}

export async function consumeUploadLink(token, file) {
  const { link, store, prepared } = await load(token);
  // Se aparta el link de forma atómica; si la foto no sirve se libera para reintentar.
  const [claimed] = await db.ApiUploadLink.update({ usedAt: new Date() }, { where: { id: link.id, usedAt: null } });
  if (!claimed) throw gone();
  let stored;
  try {
    stored = await prepared.save(file);
  } catch (error) {
    await db.ApiUploadLink.update({ usedAt: null }, { where: { id: link.id } });
    throw error;
  }
  await audit({ type: 'upload_link', ref: link.apiKeyId || `link:${link.id}`, userId: link.userId }, 'upload_photo', store.id, 'ok');
  refreshStore(store.slug);
  return { warning: stored.warning };
}
