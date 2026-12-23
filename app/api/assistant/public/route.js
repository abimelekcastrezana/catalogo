import { NextResponse } from 'next/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { assistantConfigured, AssistantUnavailable } from '@/lib/assistant/ollama';
import { cleanHistory, publicTurn } from '@/lib/assistant/publicTapi';

export const dynamic = 'force-dynamic';

// Chat público de Tapi en la home (sin cuenta). No guarda nada.
// Respuestas que no son texto (la interfaz responde sola, sin el modelo):
//   429 { code: 'limit' } → se pasó del límite: "escríbenos por WhatsApp".
//   503 { code: 'busy' }  → Tapi ocupado o apagado: contesta con las preguntas frecuentes.
// El modelo corre en el servidor propio y lo comparte el Tapi del panel: pocas pláticas públicas
// a la vez para que los vendedores no esperen.
const MAX_CONCURRENT = 2;
const state = globalThis.__publicTapi || (globalThis.__publicTapi = { inflight: 0 });

export async function POST(request) {
  const ip = clientIp(request);
  if (!allowRequest(`tapi-pub-min:${ip}`, { limit: 5, windowMs: 60_000 })
    || !allowRequest(`tapi-pub-day:${ip}`, { limit: 15, windowMs: 86_400_000 })) {
    return NextResponse.json({ code: 'limit' }, { status: 429 });
  }

  const { messages } = await request.json().catch(() => ({}));
  const history = cleanHistory(messages);
  if (history.length === 0) return NextResponse.json({ error: 'Mensaje vacío' }, { status: 400 });

  if (!assistantConfigured() || state.inflight >= MAX_CONCURRENT) {
    return NextResponse.json({ code: 'busy' }, { status: 503 });
  }

  state.inflight += 1;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // Si el visitante cerró el chat, el stream ya no acepta nada: se ignora.
      const send = (event) => { try { controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); } catch { /* cerrado */ } };
      try {
        for await (const delta of publicTurn(history, { signal: request.signal })) send({ type: 'text', delta });
        send({ type: 'done' });
      } catch (error) {
        if (!(error instanceof AssistantUnavailable) && error?.name !== 'AbortError') console.error('Tapi público:', error?.message);
        send({ type: 'busy' });
      } finally {
        state.inflight -= 1;
        try { controller.close(); } catch { /* ya cerrado */ }
      }
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
  });
}
