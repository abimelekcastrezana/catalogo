import { NextResponse } from 'next/server';
import { allowRequest } from '@/lib/rate-limit';
import { vendorForAssistant } from '@/lib/assistant/session';
import { assistantConfigured } from '@/lib/assistant/ollama';
import { learnFromMessage } from '@/lib/assistant/tapi';

export const dynamic = 'force-dynamic';

// Al registrarse desde el chat de la home: lo que el visitante le contó a Tapi de su negocio pasa a
// las notas del Tapi de su panel, para que no tenga que repetirlo. Solo recién creada la tienda y
// una vez; la nota la saca el modelo (sin precios ni datos personales), como en el panel.
const MAX_CHARS = 1200;

export async function POST(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { vendor } = auth;
  const fresh = vendor.createdAt && Date.now() - new Date(vendor.createdAt).getTime() < 3_600_000;
  if (!fresh || vendor.assistantNotes || !assistantConfigured()) return NextResponse.json({ ok: true, skipped: true });
  if (!allowRequest(`tapi-handoff:${vendor.id}`, { limit: 1, windowMs: 3_600_000 })) return NextResponse.json({ ok: true, skipped: true });

  const { messages } = await request.json().catch(() => ({}));
  const said = (Array.isArray(messages) ? messages : [])
    .filter((m) => typeof m === 'string' && m.trim())
    .map((m) => m.trim().slice(0, 500))
    .join(' ')
    .slice(0, MAX_CHARS);
  if (!said) return NextResponse.json({ ok: true, skipped: true });

  // No hace esperar al visitante: entra a su panel mientras Tapi toma la nota.
  learnFromMessage(vendor, [{ role: 'user', content: said }]).catch((error) => console.error('Notas de Tapi (home):', error?.message));
  return NextResponse.json({ ok: true });
}
