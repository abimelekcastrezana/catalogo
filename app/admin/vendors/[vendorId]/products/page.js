import { redirect } from 'next/navigation';

// Ruta antigua: la lista de productos ahora es la vista por defecto de la tienda.
export default async function AdminVendorProductsRedirect({ params, searchParams }) {
  const { vendorId } = await params;
  const { categoryId } = (await searchParams) || {};
  redirect(`/admin/vendors/${vendorId}${categoryId ? `?categoryId=${encodeURIComponent(categoryId)}` : ''}`);
}
