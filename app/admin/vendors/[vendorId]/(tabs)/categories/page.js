import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import CategoriesView from '@/app/components/store-editor/CategoriesView';

export default async function AdminVendorCategoriesPage({ params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  return <CategoriesView vendorId={vendorId} role="admin" />;
}
