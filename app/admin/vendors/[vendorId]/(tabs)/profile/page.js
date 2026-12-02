import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ProfileView from '@/app/components/store-editor/ProfileView';

export default async function AdminVendorProfilePage({ params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  const { vendorId } = await params;
  return <ProfileView vendorId={vendorId} role="admin" />;
}
