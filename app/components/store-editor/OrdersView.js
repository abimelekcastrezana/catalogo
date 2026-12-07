import db from '@/db/index.js';
import { getCountry } from '@/app/lib/countries';
import OrdersClient from './orders/OrdersClient';

// Vista "Pedidos" compartida (admin y vendedor). Los datos los carga el cliente por la API
// (con refresco cada ~30 s); aquí solo se resuelve la lada del país para los enlaces de WhatsApp.
export default async function OrdersView({ vendorId, role }) {
  const vendor = await db.Vendor.findByPk(vendorId, { attributes: ['id', 'country'] });
  if (!vendor) return null;
  return <OrdersClient vendorId={vendor.id} role={role} defaultDial={getCountry(vendor.country).dial} />;
}
