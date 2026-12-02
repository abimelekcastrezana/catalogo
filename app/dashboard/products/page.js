import { redirect } from 'next/navigation';

// Ruta antigua: Productos ahora es la vista por defecto de /dashboard (conserva query).
export default async function DashboardProductsRedirect({ searchParams }) {
  const qs = new URLSearchParams(await searchParams).toString();
  redirect(`/dashboard${qs ? `?${qs}` : ''}`);
}
