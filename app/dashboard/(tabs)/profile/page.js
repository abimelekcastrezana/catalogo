import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ProfileView from '@/app/components/store-editor/ProfileView';

export default async function DashboardProfilePage() {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;
  if (session.user.role === 'admin') redirect('/dashboard');

  return <ProfileView vendorId={session.user.vendorId} role="vendor" />;
}
