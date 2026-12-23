import { NextResponse } from 'next/server';
import { allowRequest } from '@/lib/rate-limit';
import { vendorForAssistant } from '@/lib/assistant/session';
import { runTurn, learnFromMessage } from '@/lib/assistant/tapi';
import { assistantConfigured } from '@/lib/assistant/ollama';
import { consumeMessage, refundMessage, weekResetsOn } from '@/lib/assistant/usage';
import { effectivePlan } from '@/lib/tools/plan';

export const dynamic = 'force-dynamic';

// Un turno con Tapi. Responde NDJSON en streaming (una línea JSON por evento).
export async function POST(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { session, vendor } = auth;
  if (!vendor.assistantEnabled) return NextResponse.json({ error: 'El asistente está apagado' }, { status: 403 });
  if (!assistantConfigured()) return NextResponse.json({ error: 'El asistente no está disponible' }, { status: 503 });
  if (!allowRequest(`tapi:${session.user.id}`, { limit: 20, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Vas muy rápido. Espera un momento.' }, { status: 429 });
  }

  // Límite semanal por plan (cada respuesta de Tapi cuenta como un mensaje).
  const usage = await consumeMessage(vendor);
  if (!usage.ok) {
    return NextResponse.json({
      code: 'quota',
      limit: usage.limit,
      resetsOn: weekResetsOn(),
      plan: effectivePlan(vendor).plan.key,
      error: `Ya usaste tus ${usage.limit} mensajes con Tapi de esta semana.`,
    }, { status: 429 });
  }

  const { messages } = await request.json().catch(() => ({}));
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let answered = false;
      try {
        // Aviso cuando quedan pocos mensajes en la semana.
        if (usage.remaining <= 10) controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'quota', remaining: usage.remaining, limit: usage.limit, resetsOn: weekResetsOn() })}\n`));
        for await (const event of runTurn({ vendor, userId: session.user.id, history: messages, signal: request.signal })) {
          if (!['status', 'reset', 'error'].includes(event.type)) answered = true;
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      } finally {
        // Si Tapi no pudo responder (servidor caído o error), no se cobra el mensaje.
        if (!answered) refundMessage(vendor).catch(() => {});
        controller.close();
        // Después de responder (para no hacer esperar), aprende de lo que contó del negocio.
        learnFromMessage(vendor, messages).catch((error) => console.error('Notas de Tapi:', error?.message));
      }
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  });
}
