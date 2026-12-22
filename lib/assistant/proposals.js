import 'server-only';
import crypto from 'crypto';

// Propuesta de cambios firmada: Tapi propone, el usuario confirma con un botón y el servidor
// ejecuta exactamente lo firmado. La firma impide que el navegador cambie lo que se va a ejecutar;
// la tienda y el usuario van dentro y se comparan con la sesión al confirmar.
const TTL_MS = 30 * 60000;
const secret = () => process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET || '';

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('base64url');

export function signProposal({ vendorId, userId, calls }) {
  if (!secret()) throw new Error('Falta JWT_SECRET para firmar propuestas');
  const payload = { id: crypto.randomUUID(), v: vendorId, u: userId, calls, exp: Date.now() + TTL_MS };
  const data = b64(JSON.stringify(payload));
  return { id: payload.id, token: `${data}.${sign(data)}` };
}

// Devuelve el contenido o null si la firma no cuadra o venció.
export function verifyProposal(token) {
  if (typeof token !== 'string' || token.length > 20000 || !secret()) return null;
  const [data, mac] = token.split('.');
  if (!data || !mac) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    return payload.exp > Date.now() ? payload : null;
  } catch {
    return null;
  }
}
