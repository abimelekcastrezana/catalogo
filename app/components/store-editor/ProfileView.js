import db from '@/db/index.js';
import EditVendorForm from './EditVendorForm';
import { Card, CardContent } from '@/app/components/ui/card';

// Vista "Perfil" compartida. El formulario muestra más campos solo para el admin.
export default async function ProfileView({ vendorId, role }) {
  const vendor = await db.Vendor.findByPk(vendorId, role === 'admin' ? { include: [{ model: db.User, attributes: ['id', 'email', 'emailVerifiedAt'] }] } : undefined);
  if (!vendor) return null;

  return (
    <Card className="border-[var(--border)] bg-[var(--surface)]">
      <CardContent className="pt-6">
        <EditVendorForm vendor={vendor.get({ plain: true })} role={role} />
      </CardContent>
    </Card>
  );
}
