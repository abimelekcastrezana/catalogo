import crypto from 'crypto';
import { Op, QueryTypes } from 'sequelize';
import db from '@/db/index.js';

// Códigos (6 dígitos, para teclear) y enlaces (token largo, para dar clic) de un solo uso.
// En la base de datos solo queda el hash.
export const PURPOSES = {
  verify_email: { kind: 'code', ttlMin: 15 },
  // Código de 6 dígitos para entrar sin contraseña.
  login_code: { kind: 'code', ttlMin: 15 },
  login: { kind: 'link', ttlMin: 15 },
  // Al registrarse sin contraseña: abre la sesión una sola vez, justo después de crear la cuenta.
  signup: { kind: 'link', ttlMin: 5 },
  reset_password: { kind: 'link', ttlMin: 30 },
};
export const MAX_CODE_ATTEMPTS = 5;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
// El código lleva al usuario y el propósito dentro del hash: dos usuarios con el mismo código no chocan.
const codeHash = (userId, purpose, code) => sha256(`${userId}:${purpose}:${code}`);

async function retirePrevious(userId, purpose) {
  await db.AuthToken.update({ usedAt: new Date() }, { where: { userId, purpose, usedAt: null } });
}

const expiry = (purpose) => new Date(Date.now() + PURPOSES[purpose].ttlMin * 60000);

// Nuevo código; invalida los anteriores del mismo propósito.
export async function issueCode(userId, purpose = 'verify_email') {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await retirePrevious(userId, purpose);
  await db.AuthToken.create({ userId, purpose, hash: codeHash(userId, purpose, code), expiresAt: expiry(purpose) });
  return code;
}

// 'ok' | 'invalid' | 'expired' | 'too_many'. Cada intento fallido cuenta; al quinto el código muere.
export async function checkCode(userId, code, purpose = 'verify_email') {
  const token = await db.AuthToken.findOne({
    where: { userId, purpose, usedAt: null },
    order: [['createdAt', 'DESC']],
  });
  if (!token || token.expiresAt < new Date()) return 'expired';
  if (token.attempts >= MAX_CODE_ATTEMPTS) return 'too_many';

  const given = Buffer.from(codeHash(userId, purpose, String(code ?? '').replace(/\D/g, '')));
  const expected = Buffer.from(token.hash);
  if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) {
    // Atómico: si dos peticiones llegan juntas, solo una lo usa.
    const [affected] = await db.AuthToken.update({ usedAt: new Date() }, { where: { id: token.id, usedAt: null } });
    return affected === 1 ? 'ok' : 'expired';
  }
  await token.increment('attempts');
  return token.attempts + 1 >= MAX_CODE_ATTEMPTS ? 'too_many' : 'invalid';
}

// Nuevo enlace; devuelve el token en claro (solo viaja en el correo).
export async function issueLinkToken(userId, purpose) {
  const token = crypto.randomBytes(32).toString('base64url');
  await retirePrevious(userId, purpose);
  await db.AuthToken.create({ userId, purpose, hash: sha256(token), expiresAt: expiry(purpose) });
  return token;
}

// Usa el enlace (una sola vez, atómico). Devuelve el userId o null.
export async function consumeLinkToken(token, purpose) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
  const rows = await db.sequelize.query(
    `UPDATE auth_tokens SET "usedAt" = NOW()
      WHERE hash = :hash AND purpose = :purpose AND "usedAt" IS NULL AND "expiresAt" > NOW()
      RETURNING "userId"`,
    { replacements: { hash: sha256(token), purpose }, type: QueryTypes.SELECT },
  );
  return rows[0]?.userId || null;
}

// ¿El enlace sigue vigente? (sin usarlo; para mostrar la página correcta).
export async function linkTokenIsValid(token, purpose) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) return false;
  return Boolean(await db.AuthToken.findOne({
    where: { hash: sha256(token), purpose, usedAt: null, expiresAt: { [Op.gt]: new Date() } },
    attributes: ['id'],
  }));
}

// Limpieza oportunista de lo vencido hace más de un día (se llama al emitir).
export async function pruneTokens() {
  await db.AuthToken.destroy({ where: { expiresAt: { [Op.lt]: new Date(Date.now() - 86400000) } } }).catch(() => {});
}
