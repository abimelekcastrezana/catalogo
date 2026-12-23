import bcrypt from 'bcrypt';
import { fn, col, where as sqlWhere } from 'sequelize';
import db from '@/db/index.js';
import { SITE_URL } from '@/app/lib/site';
import { sendEmail } from '@/lib/email/send';
import { verifyEmailTemplate, loginCodeTemplate, loginLinkTemplate, resetPasswordTemplate } from '@/lib/email/templates';
import { issueCode, checkCode, issueLinkToken, consumeLinkToken, pruneTokens } from '@/lib/auth/tokens';
import { ServiceError } from './serviceError';

export const MIN_PASSWORD_LENGTH = 8;

// Reglas de acceso (ver docs/AUTOSERVICIO.md):
// - Verificar el correo es obligatorio solo si la tienda se creó por registro público ('self').
//   Las cuentas creadas por el admin y las que ya existían entran como siempre; verificar es un plus.
// - El enlace para entrar y el de cambiar contraseña solo se mandan a correos VERIFICADOS: si el admin
//   tecleó mal un correo, un enlace a ese buzón le daría la tienda a un desconocido.

// ¿Esta cuenta debe verificar su correo antes de usar el panel?
export function mustVerifyEmail(user, vendor) {
  return user.role === 'vendor' && !user.emailVerifiedAt && vendor?.creationSource === 'self';
}

const normalizeEmail = (email) => (typeof email === 'string' ? email.trim() : '');

// Busca la cuenta sin importar mayúsculas (los correos viejos se guardaron tal cual se escribieron).
async function findUserByEmail(email) {
  const clean = normalizeEmail(email);
  if (!clean || clean.length > 255) return null;
  return (await db.User.findOne({ where: { email: clean } }))
    || db.User.findOne({ where: sqlWhere(fn('lower', col('email')), clean.toLowerCase()) });
}

export async function sendVerificationCode(userId) {
  const user = await db.User.findByPk(userId);
  if (!user) throw new ServiceError(404, 'Cuenta no encontrada');
  if (user.emailVerifiedAt) return { alreadyVerified: true };
  pruneTokens();
  const code = await issueCode(user.id, 'verify_email');
  const sent = await sendEmail({ to: user.email, ...verifyEmailTemplate({ code }) });
  if (!sent.ok) throw new ServiceError(503, 'No pudimos enviar el correo. Intenta en unos minutos.');
  return { sent: true, email: user.email };
}

export async function confirmEmail(userId, code) {
  const user = await db.User.findByPk(userId);
  if (!user) throw new ServiceError(404, 'Cuenta no encontrada');
  if (user.emailVerifiedAt) return { verified: true };
  const result = await checkCode(user.id, code, 'verify_email');
  if (result === 'ok') {
    await user.update({ emailVerifiedAt: new Date() });
    return { verified: true };
  }
  const messages = {
    invalid: 'Ese código no es. Revisa el correo e inténtalo de nuevo.',
    expired: 'El código venció. Te mandamos uno nuevo con "Reenviar código".',
    too_many: 'Demasiados intentos. Pide un código nuevo.',
  };
  throw new ServiceError(400, messages[result], result);
}

// Corrige un correo mal escrito antes de verificarlo (solo cuentas sin verificar) y manda código nuevo.
export async function changeUnverifiedEmail(userId, email) {
  const clean = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || clean.length > 255) throw new ServiceError(400, 'Revisa tu correo, parece que le falta algo.');
  const user = await db.User.findByPk(userId);
  if (!user) throw new ServiceError(404, 'Cuenta no encontrada');
  if (user.emailVerifiedAt) throw new ServiceError(409, 'Tu correo ya está confirmado.');
  if (clean.toLowerCase() !== user.email.toLowerCase()) {
    const other = await findUserByEmail(clean);
    if (other && other.id !== user.id) throw new ServiceError(409, 'Ya hay una cuenta con ese correo.');
    try {
      await user.update({ email: clean });
    } catch (error) {
      if (error?.name === 'SequelizeUniqueConstraintError') throw new ServiceError(409, 'Ya hay una cuenta con ese correo.');
      throw error;
    }
  }
  return sendVerificationCode(user.id);
}

// ¿Se le puede mandar un código o enlace para entrar a este correo? Sí si está confirmado, o si la
// tienda se creó por registro propio (el correo lo escribió el mismo dueño, no el admin).
async function canReceiveLogin(user) {
  if (user.emailVerifiedAt) return true;
  if (user.role !== 'vendor' || !user.vendorId) return false;
  const vendor = await db.Vendor.findByPk(user.vendorId, { attributes: ['creationSource'] });
  return vendor?.creationSource === 'self';
}

// Código de 6 dígitos para entrar sin contraseña. Respuesta siempre igual (exista o no la cuenta).
export async function requestLoginCode(email) {
  const user = await findUserByEmail(email);
  if (!user || !(await canReceiveLogin(user))) return;
  pruneTokens();
  const code = await issueCode(user.id, 'login_code');
  const sent = await sendEmail({ to: user.email, ...loginCodeTemplate({ code }) });
  if (!sent.ok) throw new ServiceError(503, 'No pudimos enviar el correo. Intenta en unos minutos.');
}

const LOGIN_CODE_ERRORS = {
  invalid: 'Ese código no es. Revisa el correo e inténtalo de nuevo.',
  expired: 'El código venció o ya se usó. Pide uno nuevo.',
  too_many: 'Demasiados intentos. Pide un código nuevo.',
};

// Para NextAuth (código): devuelve el usuario o lanza el mensaje para la pantalla.
export async function userFromLoginCode(email, code) {
  const user = await findUserByEmail(email);
  if (!user || !(await canReceiveLogin(user))) throw new Error(LOGIN_CODE_ERRORS.expired);
  const result = await checkCode(user.id, code, 'login_code');
  if (result !== 'ok') throw new Error(LOGIN_CODE_ERRORS[result] || LOGIN_CODE_ERRORS.invalid);
  // Escribir el código prueba que el correo es suyo.
  if (!user.emailVerifiedAt) await user.update({ emailVerifiedAt: new Date() });
  return user;
}

// Registro sin contraseña: token de un solo uso para abrir la sesión al terminar de registrarse.
export async function issueSignupToken(userId) {
  return issueLinkToken(userId, 'signup');
}

// Para NextAuth: no confirma el correo (eso se hace con el código que llega al registrarse).
export async function userFromSignupToken(token) {
  const userId = await consumeLinkToken(token, 'signup');
  return userId ? db.User.findByPk(userId) : null;
}

// Respuesta siempre igual (exista o no la cuenta) para no revelar qué correos están registrados.
export async function requestLoginLink(email) {
  const user = await findUserByEmail(email);
  if (!user?.emailVerifiedAt) return;
  pruneTokens();
  const token = await issueLinkToken(user.id, 'login');
  const url = `${SITE_URL}/login/enlace?token=${encodeURIComponent(token)}`;
  await sendEmail({ to: user.email, ...loginLinkTemplate({ url }) });
}

export async function requestPasswordReset(email) {
  const user = await findUserByEmail(email);
  if (!user?.emailVerifiedAt) return;
  pruneTokens();
  const token = await issueLinkToken(user.id, 'reset_password');
  const url = `${SITE_URL}/login/recuperar?token=${encodeURIComponent(token)}`;
  await sendEmail({ to: user.email, ...resetPasswordTemplate({ url }) });
}

export async function resetPassword(token, password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new ServiceError(400, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (password.length > 200) throw new ServiceError(400, 'La contraseña es demasiado larga.');
  const userId = await consumeLinkToken(token, 'reset_password');
  if (!userId) throw new ServiceError(400, 'El enlace ya se usó o venció. Pide uno nuevo.', 'invalid_token');
  const user = await db.User.findByPk(userId);
  if (!user) throw new ServiceError(400, 'El enlace ya se usó o venció. Pide uno nuevo.', 'invalid_token');
  await user.update({ password: await bcrypt.hash(password, 10) });
  // Los enlaces para entrar que quedaran pendientes dejan de servir.
  await db.AuthToken.update({ usedAt: new Date() }, { where: { userId, purpose: 'login', usedAt: null } });
  return { email: user.email };
}

// Para NextAuth: usa el enlace y devuelve el usuario listo para la sesión, o null.
export async function userFromLoginLink(token) {
  const userId = await consumeLinkToken(token, 'login');
  if (!userId) return null;
  const user = await db.User.findByPk(userId);
  if (!user) return null;
  // Abrir el enlace prueba que el correo es suyo.
  if (!user.emailVerifiedAt) await user.update({ emailVerifiedAt: new Date() });
  return user;
}

// Para NextAuth (contraseña): misma búsqueda de siempre, más tolerante con mayúsculas.
export async function userFromPassword(email, password) {
  const user = await findUserByEmail(email);
  if (!user || typeof password !== 'string') return null;
  return (await bcrypt.compare(password, user.password)) ? user : null;
}
