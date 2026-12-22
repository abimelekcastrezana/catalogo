import db from '@/db/index.js';
import { normalizeTapiLook } from '@/app/lib/tapi';
import { ACTIVE_STATUSES } from '@/lib/services/onboardingService';
import AccountCardClient from './AccountCardClient';

// Perfil del vendedor: correo (confirmarlo es opcional para cuentas del admin y anteriores; da
// acceso con enlace y recuperar contraseña), Tapi prendido/apagado y primeros pasos.
export default async function AccountCard({ userId, vendorId }) {
  const [user, vendor] = await Promise.all([
    db.User.findByPk(userId, { attributes: ['email', 'emailVerifiedAt'] }),
    db.Vendor.findByPk(vendorId, { attributes: ['assistantEnabled', 'assistantLook', 'onboardingStatus'] }),
  ]);
  if (!user || !vendor) return null;
  return (
    <AccountCardClient
      email={user.email}
      verified={Boolean(user.emailVerifiedAt)}
      assistantEnabled={vendor.assistantEnabled !== false}
      assistantAvailable={Boolean(process.env.OLLAMA_URL)}
      look={normalizeTapiLook(vendor.assistantLook)}
      stepsActive={ACTIVE_STATUSES.includes(vendor.onboardingStatus)}
    />
  );
}
