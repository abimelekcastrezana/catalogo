import { orderDetailHandler, orderUpdateHandler } from '@/lib/services/orderHandlers';

// Detalle y gestión (estado, nota interna) de un pedido. Solo el vendedor dueño de la tienda.
export const GET = orderDetailHandler('vendor');
export const PATCH = orderUpdateHandler('vendor');
