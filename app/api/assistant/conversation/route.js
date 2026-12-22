import { NextResponse } from 'next/server';
import db from '@/db/index.js';
import { vendorForAssistant } from '@/lib/assistant/session';

// La plática con Tapi guardada por tienda, para seguirla desde otro teléfono o compu.
// Solo se guardan campos conocidos y los últimos mensajes; siempre la tienda de la sesión.
const MAX_MESSAGES = 40;
const MAX_BYTES = 150_000;
const FIELDS = {
  id: 'string', role: 'string', kind: 'string', content: 'string', state: 'string', target: 'string',
  productId: 'string', label: 'string', url: 'string', token: 'string', requestId: 'string', chosen: 'string',
  hidden: 'boolean', lines: 'array', errors: 'array', product: 'object',
};
const ROLES = new Set(['user', 'assistant']);

function clean(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter((m) => m && typeof m === 'object' && ROLES.has(m.role) && m.kind !== 'status')
    .slice(-MAX_MESSAGES)
    .map((m) => {
      const out = {};
      for (const [key, type] of Object.entries(FIELDS)) {
        const v = m[key];
        if (v === undefined || v === null) continue;
        if (type === 'array' ? Array.isArray(v) : type === 'object' ? typeof v === 'object' && !Array.isArray(v) : typeof v === type) {
          out[key] = type === 'string' ? v.slice(0, 4000) : v;
        }
      }
      return out;
    });
}

export async function GET() {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const row = await db.AssistantConversation.findByPk(auth.vendor.id);
  return NextResponse.json({ messages: row?.messages || [], updatedAt: row?.updatedAt || null });
}

export async function PUT(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = await request.json().catch(() => ({}));
  const messages = clean(body.messages);
  if (JSON.stringify(messages).length > MAX_BYTES) return NextResponse.json({ error: 'Plática muy larga' }, { status: 413 });
  await db.AssistantConversation.upsert({ vendorId: auth.vendor.id, messages });
  return NextResponse.json({ ok: true });
}
