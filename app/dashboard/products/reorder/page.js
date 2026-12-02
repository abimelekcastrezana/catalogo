import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ReorderView from '@/app/components/store-editor/ReorderView';

export default async function DashboardProductsReorderPage() {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;
  if (session.user.role === 'admin') redirect('/dashboard');

  // vendorId SIEMPRE de la sesión.
  return <ReorderView vendorId={session.user.vendorId} basePath="/dashboard" role="vendor" />;
}
