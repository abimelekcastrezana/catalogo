import { NextResponse } from 'next/server';
import db from '@/db/index.js';
import { allowRequest } from '@/lib/rate-limit';
import { vendorForAssistant } from '@/lib/assistant/session';
import { generateJson, AssistantUnavailable } from '@/lib/assistant/ollama';

// Tres frases cortas para la tienda, solo a partir de su nombre y sus productos. Es una consulta
// aparte y acotada (sin la plática), para que el modelo no se distraiga ni copie ejemplos.
// ?otras=Frase 1|Frase 2 pide opciones distintas a las ya mostradas.
const SCHEMA = {
  type: 'object',
  properties: { frases: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 } },
  required: ['frases'],
};

export async function GET(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { vendor } = auth;
  if (!allowRequest(`tapi-slogans:${vendor.id}`, { limit: 10, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Vas muy rápido. Espera un momento.' }, { status: 429 });
  }

  const products = await db.Product.findAll({
    where: { vendorId: vendor.id },
    attributes: ['name'],
    order: [['position', 'ASC'], ['createdAt', 'ASC']],
    limit: 15,
  });
  if (!products.length) {
    return NextResponse.json({ error: 'Primero agrega un producto: la frase se arma con lo que vendes.' }, { status: 400 });
  }
  const names = products.map((p) => p.name.slice(0, 60)).join(', ');
  const avoid = (new URL(request.url).searchParams.get('otras') || '').split('|').map((s) => s.trim()).filter(Boolean).slice(0, 9);

  try {
    const out = await generateJson({
      system: 'Escribes frases cortas (slogans) para tiendas de negocios locales en México. Español de México, cálido y sencillo. Sin emojis, sin comillas.',
      prompt: `Tienda: "${vendor.name.slice(0, 60)}". Vende: ${names}.${vendor.assistantNotes ? `\nSobre la tienda: ${vendor.assistantNotes.replace(/\n/g, '; ')}` : ''}
Escribe 3 frases distintas de máximo 8 palabras para esta tienda.
- Primero piensa qué tipo de negocio es por sus productos y habla de eso en general (el giro), no copies la lista de productos.
- Que suenen atractivas y cercanas: lo que el cliente gana o siente al comprar aquí.
- No pongas el nombre de la tienda. No inventes cosas que no vende.${avoid.length ? `\nNo repitas estas: ${avoid.join(' / ')}.` : ''}`,
      schema: SCHEMA,
    });
    const frases = (Array.isArray(out?.frases) ? out.frases : [])
      .map((f) => String(f).replace(/^["«“'\s\d.)-]+|["»”'\s.]+$/g, '').trim())
      .filter((f) => f.length >= 3 && f.length <= 80)
      .slice(0, 3);
    if (!frases.length) throw new AssistantUnavailable('Sin frases');
    return NextResponse.json({ frases });
  } catch (error) {
    if (!(error instanceof AssistantUnavailable)) console.error('Frases de Tapi:', error);
    return NextResponse.json({ error: 'Ahorita no pude pensar frases. Intenta de nuevo o escribe la tuya.' }, { status: 503 });
  }
}
