import 'server-only';
import db from '@/db/index.js';
import { getUserSession } from '@/lib/auth/getSession';
import { mustVerifyEmail } from '@/lib/services/accountService';

// Vendedor con sesión, su tienda activa y su correo en regla (si debía verificarlo).
// Devuelve { session, vendor } o { error, status }.
export async function vendorForAssistant() {
  const session = await getUserSession();
  if (!session?.user?.vendorId || session.user.role !== 'vendor') return { error: 'Inicia sesión', status: 401 };
  const [vendor, user] = await Promise.all([
    db.Vendor.findByPk(session.user.vendorId),
    db.User.findByPk(session.user.id, { attributes: ['id', 'role', 'emailVerifiedAt'] }),
  ]);
  if (!vendor || !vendor.isActive || !user) return { error: 'Tienda no disponible', status: 404 };
  if (mustVerifyEmail(user, vendor)) return { error: 'Confirma tu correo primero', status: 403 };
  return { session, vendor };
}
