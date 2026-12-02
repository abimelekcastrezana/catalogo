import Link from 'next/link';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';

const MESSAGES = {
  admin: { text: 'Necesitas iniciar sesión como admin.', href: '/login', label: 'Ir a login', variant: 'default' },
  session: { text: 'Necesitas iniciar sesión primero.', href: '/login', label: 'Ir a login', variant: 'default' },
  notFound: { text: 'Tienda no encontrada.', href: null, label: null },
};

// Tarjeta de acceso denegado / no encontrado compartida por los wrappers de admin y dashboard.
export default function AccessMessage({ kind, backHref }) {
  const m = MESSAGES[kind];
  return (
    <main className="page-shell">
      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardContent className="pt-6 text-center space-y-3">
          <p className="text-[var(--text)]">{m.text}</p>
          {m.href && <Link href={m.href}><Button>{m.label}</Button></Link>}
          {!m.href && backHref && <Link href={backHref}><Button variant="ghost">Volver</Button></Link>}
        </CardContent>
      </Card>
    </main>
  );
}
