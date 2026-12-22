import { NextResponse } from 'next/server';
import { allowRequest } from '@/lib/rate-limit';
import { vendorForAssistant } from '@/lib/assistant/session';
import { tapiContext } from '@/lib/assistant/tapi';
import { executeTool, validateToolArgs } from '@/lib/tools';

// Acciones directas de las tarjetas del chat de Tapi (sin pasar por el modelo): el usuario llenó
// la tarjeta y tocó el botón, eso ya es su confirmación. Mismas herramientas que el MCP, siempre
// sobre la tienda de la sesión.
//   { action: 'create_product', name, price, requestId }  ·  { action: 'set_slogan', slogan }
export async function POST(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { session, vendor } = auth;
  if (!allowRequest(`tapi-quick:${session.user.id}`, { limit: 30, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Vas muy rápido. Espera un momento.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const ctx = tapiContext({ vendorId: vendor.id, userId: session.user.id });

  let tool;
  let args;
  if (body.action === 'create_product') {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const price = Number(String(body.price ?? '').replace(/[$,\s]/g, ''));
    if (!name) return NextResponse.json({ error: 'Escribe el nombre del producto' }, { status: 400 });
    if (!Number.isFinite(price) || price < 0) return NextResponse.json({ error: 'Escribe un precio válido' }, { status: 400 });
    tool = 'create_product';
    args = { name, price, ...(typeof body.requestId === 'string' && { requestId: `quick:${body.requestId}`.slice(0, 100) }) };
  } else if (body.action === 'set_slogan') {
    const slogan = typeof body.slogan === 'string' ? body.slogan.trim() : '';
    if (!slogan) return NextResponse.json({ error: 'Falta la frase' }, { status: 400 });
    tool = 'update_store';
    args = { slogan };
  } else {
    return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });
  }

  const problem = validateToolArgs(ctx, tool, args);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const result = await executeTool(ctx, tool, args);
  if (!result.ok) return NextResponse.json({ error: result.error.message }, { status: 400 });

  if (tool === 'create_product') {
    const p = result.data?.product;
    return NextResponse.json({ product: { id: p.productId, name: p.name, price: args.price } });
  }
  return NextResponse.json({ slogan: args.slogan });
}
