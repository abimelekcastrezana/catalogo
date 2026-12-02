import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ProductsView from '@/app/components/store-editor/ProductsView';

export default async function AdminVendorProductsPage({ params, searchParams }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  return <ProductsView vendorId={vendorId} basePath={`/admin/vendors/${vendorId}`} role="admin" searchParams={searchParams} />;
}
