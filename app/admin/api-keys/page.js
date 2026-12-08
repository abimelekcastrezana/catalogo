import Link from 'next/link';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ApiKeysCard from '@/app/components/ApiKeysCard';
import VendorKeysCard from '@/app/components/VendorKeysCard';
import { Button } from '@/app/components/ui/button';
import { SITE_URL } from '@/app/lib/site';

export const dynamic = 'force-dynamic';

export default async function AdminApiKeysPage() {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') return <AccessMessage kind="admin" />;

  return (
    <main className="page-shell">
      <div><Link href="/admin"><Button variant="ghost">Volver al panel</Button></Link></div>
      <ApiKeysCard mcpUrl={`${SITE_URL}/api/mcp`} admin />
      <VendorKeysCard />
    </main>
  );
}
