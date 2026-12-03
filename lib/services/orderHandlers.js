import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { isUuid } from '@/app/lib/orders';
import { serviceErrorResponse } from './serviceError';
import { listBoard, listOrders, getOrder, updateOrder, orderCounts, ordersActivity } from './orderService';

// Handlers compartidos de las rutas privadas de pedidos. Hay dos juegos de rutas, como en el resto
// de la API: /api/vendors/[vendorId]/orders (vendedor) y /api/admin/vendors/[vendorId]/orders (admin).
// La diferencia es solo la autorización (`role`).

const noStore = (response) => {
  response.headers.set('Cache-Control', 'no-store');
  return response;
};
const json = (data, status = 200) => noStore(NextResponse.json(data, { status }));

// Devuelve { session, vendorId } o una respuesta de error.
async function authorize(role, params) {
  const session = await getUserSession();
  if (!session) return { error: json({ error: 'Unauthorized' }, 401) };

  const { vendorId } = await params;
  if (role === 'admin') {
    if (session.user.role !== 'admin') return { error: json({ error: 'Forbidden' }, 403) };
    if (!isUuid(vendorId) || !(await db.Vendor.count({ where: { id: vendorId } }))) {
      return { error: json({ error: 'Tienda no encontrada.' }, 404) };
    }
  } else if (session.user.vendorId !== vendorId) {
    // El vendedor solo ve los pedidos de la tienda de su sesión.
    return { error: json({ error: 'Forbidden' }, 403) };
  }
  return { session, vendorId };
}

export function ordersListHandler(role) {
  return async function GET(request, { params }) {
    const auth = await authorize(role, params);
    if (auth.error) return auth.error;
    try {
      const url = new URL(request.url);
      // ?summary=1: solo los contadores (la pestaña los consulta cada ~30 s).
      if (url.searchParams.get('summary')) {
        return json(await ordersActivity(auth.vendorId));
      }
      // ?board=1: columnas por estado para el tablero (entregadoLimit / canceladoLimit = cuántos mostrar).
      if (url.searchParams.get('board')) {
        return json(await listBoard(auth.vendorId, {
          entregado: url.searchParams.get('entregadoLimit'),
          cancelado: url.searchParams.get('canceladoLimit'),
        }, url.searchParams.get('q') || ''));
      }
      const result = await listOrders(auth.vendorId, {
        status: url.searchParams.get('status') || '',
        page: url.searchParams.get('page') || 1,
        pageSize: url.searchParams.get('pageSize') || undefined,
        q: url.searchParams.get('q') || '',
      });
      return json(result);
    } catch (error) {
      return noStore(serviceErrorResponse(error, 'Error al cargar los pedidos'));
    }
  };
}

export function orderDetailHandler(role) {
  return async function GET(request, { params }) {
    const auth = await authorize(role, params);
    if (auth.error) return auth.error;
    try {
      const { orderId } = await params;
      return json({ order: await getOrder(auth.vendorId, orderId) });
    } catch (error) {
      return noStore(serviceErrorResponse(error, 'Error al cargar el pedido'));
    }
  };
}

export function orderUpdateHandler(role) {
  return async function PATCH(request, { params }) {
    const auth = await authorize(role, params);
    if (auth.error) return auth.error;

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Cuerpo inválido.' }, 400);
    }
    try {
      const { orderId } = await params;
      const order = await updateOrder(auth.vendorId, orderId, body, auth.session.user.id);
      return json({ order, counts: await orderCounts(auth.vendorId) });
    } catch (error) {
      return noStore(serviceErrorResponse(error, 'Error al actualizar el pedido'));
    }
  };
}
