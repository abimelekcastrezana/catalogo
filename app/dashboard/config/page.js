import { redirect } from 'next/navigation';

// Ruta antigua: la configuración ahora es la pestaña Perfil.
export default async function DashboardConfigRedirect({ searchParams }) {
  const qs = new URLSearchParams(await searchParams).toString();
  redirect(`/dashboard/profile${qs ? `?${qs}` : ''}`);
}
