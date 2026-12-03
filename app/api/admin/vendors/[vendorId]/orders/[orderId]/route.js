import { orderDetailHandler, orderUpdateHandler } from '@/lib/services/orderHandlers';

export const GET = orderDetailHandler('admin');
export const PATCH = orderUpdateHandler('admin');
