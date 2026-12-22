import { Card, CardHeader, CardTitle } from '@/app/components/ui/card';
import BackButton from '@/app/components/BackButton';
import ThemeSwitcher from '@/app/components/ThemeSwitcher';
import SignOutButton from '@/app/components/SignOutButton';
import PlanLine from './PlanLine';
import VendorTabs from './VendorTabs';
import StoreQrButton from './StoreQrButton';
import { getPlan } from '@/app/lib/plans';
import { normalizeTapiLook } from '@/app/lib/tapi';
import TapiDock from '@/app/components/tapi/TapiDock';

// Encabezado compartido de "Editar tienda" (admin y vendedor): título, link público + QR,
// iconos de tema / volver / cerrar sesión y pestañas.
// basePath: '/admin/vendors/<id>' o '/dashboard'. backHref: solo el admin lo usa (Volver).
// role: 'admin' | 'vendor' (a qué API consulta el contador de pedidos nuevos).
// showPlan: el vendedor ve su plan arriba de todo (en el admin vive en la barra de herramientas).
export default function StoreEditorShell({ vendor, basePath, backHref, role = 'vendor', showPlan = false, children }) {
  const baseUrl = (process.env.NEXTAUTH_URL || 'http://localhost:3000').replace(/\/$/, '');
  const publicUrl = `${baseUrl}/${vendor.slug}`;
  const publicLabel = publicUrl.replace(/^https?:\/\//, '');
  const logoSrc = vendor.logoUrl
    ? vendor.logoUrl.startsWith('/')
      ? `/api/uploads${vendor.logoUrl.replace(/^\/uploads\/?/, '/')}`
      : vendor.logoUrl
    : null;

  return (
    <main className="page-shell">
      {showPlan && <PlanLine plan={vendor.plan} expiresAt={vendor.planExpiresAt} />}
      <Card className="min-w-0 border-[var(--border)] bg-[var(--surface)]">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="page-title min-w-0">Editar tienda</CardTitle>
            <div className="flex items-center gap-1 shrink-0 -mr-2">
              <ThemeSwitcher />
              {backHref && <BackButton fallback={backHref} compact />}
              <SignOutButton compact />
            </div>
          </div>
          <div className="mt-1 flex items-center gap-1 min-w-0">
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={publicUrl}
              className="min-w-0 truncate text-sm font-medium text-[var(--brand,var(--text))] underline-offset-2 hover:underline"
            >
              {publicLabel}
            </a>
            <StoreQrButton url={publicUrl} label={publicLabel} logoSrc={logoSrc} slug={vendor.slug} />
          </div>
          <div className="pt-3">
            <VendorTabs basePath={basePath} vendorId={vendor.id} role={role} alerts={role === 'admin' || getPlan(vendor.plan).orders} />
          </div>
        </CardHeader>
      </Card>
      {children}
      {/* Tapi solo en el panel del vendedor (el admin no lo ve). */}
      {role === 'vendor' && process.env.OLLAMA_URL && vendor.assistantEnabled !== false && (
        // Espacio para que la bolita no tape lo último de la página.
        <div aria-hidden="true" className="h-12" />
      )}
      {role === 'vendor' && (
        <TapiDock
          vendorId={vendor.id}
          storeName={vendor.name}
          hasLogo={Boolean(vendor.logoUrl)}
          hasSlogan={Boolean(vendor.slogan?.trim())}
          initialLook={normalizeTapiLook(vendor.assistantLook)}
          initialEnabled={vendor.assistantEnabled !== false}
          available={Boolean(process.env.OLLAMA_URL)}
        />
      )}
    </main>
  );
}
