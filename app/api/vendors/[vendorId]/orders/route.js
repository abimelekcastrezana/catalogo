import { NextResponse } from 'next/server';
import { ordersListHandler } from '@/lib/services/orderHandlers';
import { upsertPublicOrder } from '@/lib/services/orderService';
import { serviceErrorResponse } from '@/lib/services/serviceError';
import { allowRequest, clientIp } from '@/lib/rate-limit';

// GET (con sesión): lista de pedidos de la tienda del vendedor.
export const GET = ordersListHandler('vendor');

// Límites por IP (en memoria, ver lib/rate-limit.js). Altas y ediciones tienen cupos SEPARADOS:
// el de ediciones es más holgado (un cliente ajusta su pedido varias veces) y no consume el de altas.
// Un POST con un clientOrderId que ya existe se cuenta como alta (es el cupo más estricto).
const LIMITS = {
  create: { store: { limit: 8, windowMs: 10 * 60 * 1000 }, global: { limit: 30, windowMs: 60 * 60 * 1000 } },
  update: { store: { limit: 30, windowMs: 10 * 60 * 1000 }, global: { limit: 120, windowMs: 60 * 60 * 1000 } },
};
const MAX_BODY_BYTES = 32 * 1024;

async function handlePublicWrite(request, params, mode) {
  const { vendorId: vendorRef } = await params;

  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) return NextResponse.json({ error: 'Solicitud demasiado grande.' }, { status: 413 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Cuerpo inválido.' }, { status: 400 });

  // Sin cabecera de IP (sin proxy / desarrollo local) todos comparten la clave "unknown": se amplía
  // el cupo para no bloquear a clientes legítimos juntos; el límite fino solo aplica con IP real.
  const ip = clientIp(request);
  const scale = ip === 'unknown' ? 20 : 1;
  const limits = LIMITS[mode === 'update' ? 'update' : 'create'];
  const bucket = mode === 'update' ? 'orders-edit' : 'orders';
  const store = { ...limits.store, limit: limits.store.limit * scale };
  const global = { ...limits.global, limit: limits.global.limit * scale };
  if (!allowRequest(`${bucket}:global:${ip}`, global) || !allowRequest(`${bucket}:${String(vendorRef).slice(0, 100)}:${ip}`, store)) {
    return NextResponse.json({ error: 'Demasiados pedidos seguidos. Intenta de nuevo en unos minutos.' }, { status: 429 });
  }

  try {
    const { id, number, status, total, lines, created, updated } = await upsertPublicOrder(vendorRef, body, { mode });
    // Solo lo mínimo para el propio cliente: nunca se devuelven datos personales ni de otros pedidos.
    // `total` y `lines` son los precios vigentes recalculados en el servidor.
    const response = NextResponse.json({ id, number, status, total, lines, updated }, { status: created ? 201 : 200 });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo guardar el pedido');
  }
}

// POST (PÚBLICO, sin sesión): el cliente final registra su pedido al pulsar "Finalizar pedido por
// WhatsApp". `vendorId` acepta el id o el slug de la tienda. Nunca se confía en precios del cliente.
// Con un clientOrderId que ya existe en esa tienda se comporta como PUT (reenvío / edición).
export async function POST(request, { params }) {
  return handlePublicWrite(request, params, 'create');
}

// PUT (PÚBLICO): edita un pedido propio (clientOrderId + tienda). Solo mientras siga en nuevo o
// confirmado, dentro de 24 h y con menos de 20 ediciones; si no, 409 { code: 'not_editable' }.
export async function PUT(request, { params }) {
  return handlePublicWrite(request, params, 'update');
}
