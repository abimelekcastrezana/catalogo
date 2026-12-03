import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import StoreEditorShell from '@/app/components/store-editor/StoreEditorShell';

// Wrapper delgado del admin: autoriza, carga la tienda y delega en el módulo compartido.
export default async function AdminVendorLayout({ children, params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) return <AccessMessage kind="notFound" backHref="/admin" />;

  return (
    <StoreEditorShell vendor={vendor} basePath={`/admin/vendors/${vendor.id}`} backHref="/admin" role="admin">
      {children}
    </StoreEditorShell>
  );
}
