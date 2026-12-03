import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import OrdersView from '@/app/components/store-editor/OrdersView';

export default async function AdminVendorOrdersPage({ params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  return <OrdersView vendorId={vendorId} role="admin" />;
}
