import { NextResponse } from 'next/server';
import { getPublicOrderStatus } from '@/lib/services/orderService';
import { serviceErrorResponse } from '@/lib/services/serviceError';
import { allowRequest, clientIp } from '@/lib/rate-limit';

// Consulta PÚBLICA mínima del propio pedido: ¿en qué estado está y se puede editar? La autoriza
// conocer el clientOrderId (UUID aleatorio generado en el navegador del cliente). El id va en una
// cabecera (no en la URL) para que no quede en historiales ni registros de acceso.
const LOOKUP = { limit: 60, windowMs: 10 * 60 * 1000 };

export async function GET(request, { params }) {
  const { vendorId: vendorRef } = await params;
  const ip = clientIp(request);
  const limit = { ...LOOKUP, limit: LOOKUP.limit * (ip === 'unknown' ? 20 : 1) };
  if (!allowRequest(`orders-mine:${ip}`, limit)) {
    return NextResponse.json({ error: 'Demasiadas consultas. Intenta de nuevo en unos minutos.' }, { status: 429 });
  }

  try {
    const info = await getPublicOrderStatus(vendorRef, request.headers.get('x-client-order-id') || '');
    const response = NextResponse.json(info);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo consultar el pedido');
  }
}
