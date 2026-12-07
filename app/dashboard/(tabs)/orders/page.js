import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import OrdersView from '@/app/components/store-editor/OrdersView';

export default async function DashboardOrdersPage() {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;
  if (session.user.role === 'admin') redirect('/dashboard');

  return <OrdersView vendorId={session.user.vendorId} role="vendor" />;
}
