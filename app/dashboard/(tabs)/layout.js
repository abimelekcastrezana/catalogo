import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import StoreEditorShell from '@/app/components/store-editor/StoreEditorShell';
import VerifyEmailScreen from '@/app/components/store-editor/VerifyEmailScreen';
import { mustVerifyEmail } from '@/lib/services/accountService';

// Wrapper delgado del vendedor. SEGURIDAD: el vendorId sale SIEMPRE de la sesión,
// estas rutas no leen params ni query para decidir qué tienda mostrar.
export default async function DashboardLayout({ children }) {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;

  // El admin no tiene tienda propia: ve su panel (page.js) o es redirigido (subrutas).
  if (session.user.role === 'admin') return children;

  const vendor = session.user.vendorId ? await db.Vendor.findByPk(session.user.vendorId) : null;
  if (!vendor) return <AccessMessage kind="notFound" />;

  // Solo las cuentas que se registraron solas deben confirmar su correo; las creadas por el admin
  // y las que ya existían entran como siempre.
  const user = await db.User.findByPk(session.user.id, { attributes: ['id', 'email', 'role', 'emailVerifiedAt'] });
  if (user && mustVerifyEmail(user, vendor)) {
    return <VerifyEmailScreen email={user.email} storeName={vendor.name} />;
  }

  return (
    <StoreEditorShell vendor={vendor} basePath="/dashboard" role="vendor" showPlan>
      {children}
    </StoreEditorShell>
  );
}
