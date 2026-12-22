import Link from 'next/link';
import { getUserSession } from '@/lib/auth/getSession';
import AccessMessage from '@/app/components/store-editor/AccessMessage';
import ProductsView from '@/app/components/store-editor/ProductsView';
import FirstSteps from '@/app/components/onboarding/FirstSteps';
import db from '@/db/index.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';

export default async function DashboardPage({ searchParams }) {
  const session = await getUserSession();
  if (!session) return <AccessMessage kind="session" />;

  if (session.user.role === 'admin') {
    return (
      <main className="page-shell">
        <Card className="border-[var(--border)] bg-[var(--surface)]">
          <CardHeader>
            <CardTitle className="page-title">Panel de administración</CardTitle>
            <p className="page-subtitle">Gestiona vendedores y categorías de forma segura.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-[var(--muted)]">Usuario: {session.user?.email}</p>
            <div className="flex gap-3 flex-wrap mt-4">
              <Link href="/admin/vendors"><Button variant="ghost">Gestionar tiendas</Button></Link>
              <Link href="/admin/categories"><Button variant="ghost">Gestionar categorías</Button></Link>
              <Link href="/admin/api-keys"><Button variant="ghost">Agentes de IA</Button></Link>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  // vendorId SIEMPRE de la sesión.
  const vendor = await db.Vendor.findByPk(session.user.vendorId);
  return (
    <>
      {vendor && <FirstSteps vendor={vendor} />}
      <ProductsView vendorId={session.user.vendorId} basePath="/dashboard" role="vendor" searchParams={searchParams} />
    </>
  );
}
