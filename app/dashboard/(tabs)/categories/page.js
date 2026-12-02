import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import CategoriesView from '@/app/components/store-editor/CategoriesView';

export default async function DashboardCategoriesPage() {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;
  if (session.user.role === 'admin') redirect('/dashboard');

  return <CategoriesView vendorId={session.user.vendorId} role="vendor" />;
}
