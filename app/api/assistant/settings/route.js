import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { normalizeTapiLook } from '@/app/lib/tapi';

// Lo que Tapi sabe de la tienda (sus notas), para verlo y corregirlo.
export async function GET() {
  const session = await getUserSession();
  if (!session?.user?.vendorId || session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const vendor = await db.Vendor.findByPk(session.user.vendorId, { attributes: ['id', 'assistantNotes'] });
  if (!vendor) return NextResponse.json({ error: 'Tienda no encontrada' }, { status: 404 });
  return NextResponse.json({ notes: vendor.assistantNotes || '' });
}

// Prender/apagar a Tapi, personalizarlo (nombre, color, ropita) y corregir sus notas, para la tienda de la sesión.
export async function PATCH(request) {
  const session = await getUserSession();
  if (!session?.user?.vendorId || session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const vendor = await db.Vendor.findByPk(session.user.vendorId);
  if (!vendor) return NextResponse.json({ error: 'Tienda no encontrada' }, { status: 404 });

  const changes = {};
  if (typeof body.enabled === 'boolean') changes.assistantEnabled = body.enabled;
  if (body.look && typeof body.look === 'object') changes.assistantLook = normalizeTapiLook(body.look);
  if (typeof body.notes === 'string') changes.assistantNotes = body.notes.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n').slice(0, 600) || null;
  if (!Object.keys(changes).length) return NextResponse.json({ error: 'Nada que guardar' }, { status: 400 });

  await vendor.update(changes);
  return NextResponse.json({ enabled: vendor.assistantEnabled, look: normalizeTapiLook(vendor.assistantLook) });
}
