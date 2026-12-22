import { NextResponse } from 'next/server';
import db from '@/db/index.js';
import { allowRequest } from '@/lib/rate-limit';
import { assertUploadSize } from '@/lib/services/imageService';
import { serviceErrorResponse } from '@/lib/services/serviceError';
import { effectivePlan } from '@/lib/tools/plan';
import { preparePhoto } from '@/lib/tools/photoTargets';
import { ToolError } from '@/lib/tools/errors';
import { vendorForAssistant } from '@/lib/assistant/session';

export const maxDuration = 60;

// Lista para el botón de cámara del chat: el logo y los productos de la tienda de la sesión,
// con cuántas fotos tiene cada uno (máximo 2). No depende del modelo.
export async function GET() {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { vendor } = auth;
  const products = await db.Product.findAll({
    where: { vendorId: vendor.id },
    attributes: ['id', 'name', 'position', 'createdAt'],
    include: [{ model: db.ProductImage, attributes: ['id'], required: false }],
    order: [['position', 'ASC'], ['createdAt', 'DESC']],
    limit: 100,
  });
  return NextResponse.json({
    hasLogo: Boolean(vendor.logoUrl),
    products: products.map((p) => ({ id: p.id, name: p.name, photos: p.ProductImages?.length || 0 })),
  });
}

// Foto de producto o logo desde el chat de Tapi. Misma validación y guardado que el MCP
// (preparePhoto: el producto debe ser de la tienda de la sesión, máximo 2 fotos).
export async function POST(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { vendor } = auth;
  if (!allowRequest(`tapi-upload:${vendor.id}`, { limit: 20, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Vas muy rápido. Espera un momento.' }, { status: 429 });
  }

  try {
    assertUploadSize(request);
    const form = await request.formData();
    const target = form.get('target') === 'logo' ? 'logo' : 'product';
    const productId = typeof form.get('productId') === 'string' ? form.get('productId') : null;
    const file = form.get('image');
    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Falta la foto' }, { status: 400 });
    }
    const { plan } = effectivePlan(vendor);
    const photo = await preparePhoto(vendor, plan, { target, productId });
    const stored = await photo.save(file);
    return NextResponse.json({ ok: true, label: photo.label, url: stored.path, warning: stored.warning || null });
  } catch (error) {
    if (error instanceof ToolError) {
      const status = error.code === 'not_found' ? 404 : 400;
      const message = error.code === 'photo_limit' ? 'Ese producto ya tiene 2 fotos. Cámbialas desde el producto.' : error.message;
      return NextResponse.json({ error: message }, { status });
    }
    return serviceErrorResponse(error, 'Error subiendo la foto desde Tapi');
  }
}
