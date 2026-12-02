import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ReorderView from '@/app/components/store-editor/ReorderView';

export default async function AdminVendorProductsReorderPage({ params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  return <ReorderView vendorId={vendorId} basePath={`/admin/vendors/${vendorId}`} role="admin" />;
}
