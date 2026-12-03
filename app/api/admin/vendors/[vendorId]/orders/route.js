import { ordersListHandler } from '@/lib/services/orderHandlers';

// Pedidos de cualquier tienda (solo admin).
export const GET = ordersListHandler('admin');
