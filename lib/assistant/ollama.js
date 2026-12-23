import 'server-only';

// Cliente mínimo de Ollama (API /api/chat con streaming NDJSON). Solo lo usa el servidor:
// el navegador nunca habla con Ollama (no tiene contraseña y no debe quedar expuesto).
// Variables: OLLAMA_URL (p. ej. http://192.168.1.50:11434) y OLLAMA_MODEL.
export const DEFAULT_MODEL = 'qwen3.5-9b-64k';

export function assistantConfigured() {
  return Boolean(process.env.OLLAMA_URL);
}

export class AssistantUnavailable extends Error {}

// Genera los pedazos de la respuesta: { content?, tool_calls?, done }.
// maxTokens (opcional) corta la respuesta: el Tapi público de la home contesta corto.
export async function* streamChat({ messages, tools, signal, maxTokens }) {
  const base = (process.env.OLLAMA_URL || '').replace(/\/$/, '');
  if (!base) throw new AssistantUnavailable('OLLAMA_URL no está configurada');

  const timeout = AbortSignal.timeout(90000);
  let res;
  try {
    res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL || DEFAULT_MODEL,
        messages,
        tools,
        stream: true,
        think: false,
        keep_alive: '30m',
        // Sin num_ctx: usar el del modelo evita que Ollama lo recargue (y saque de memoria al que ya está).
        // presence_penalty 0: el modelo 64k trae 1.5, que lo empuja a inventar productos y precios.
        options: { temperature: 0.3, presence_penalty: 0, top_p: 0.9, ...(maxTokens ? { num_predict: maxTokens } : {}) },
      }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    throw new AssistantUnavailable(error?.message || 'No se pudo conectar con Ollama');
  }
  if (!res.ok || !res.body) {
    throw new AssistantUnavailable(`Ollama respondió ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline;
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;
      const chunk = JSON.parse(line);
      if (chunk.error) throw new AssistantUnavailable(chunk.error);
      yield { content: chunk.message?.content || '', tool_calls: chunk.message?.tool_calls, done: chunk.done };
    }
  }
}

// Una sola respuesta en JSON con forma fija (format = esquema JSON de Ollama). Para tareas cortas
// y acotadas (p. ej. proponer frases) donde no queremos que el modelo decida nada más.
export async function generateJson({ system, prompt, schema, temperature = 0.8 }) {
  const base = (process.env.OLLAMA_URL || '').replace(/\/$/, '');
  if (!base) throw new AssistantUnavailable('OLLAMA_URL no está configurada');
  let res;
  try {
    res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OLLAMA_MODEL || DEFAULT_MODEL,
        messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
        stream: false,
        think: false,
        keep_alive: '30m',
        format: schema,
        options: { temperature, presence_penalty: 0, top_p: 0.9 },
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    throw new AssistantUnavailable(error?.message || 'No se pudo conectar con Ollama');
  }
  if (!res.ok) throw new AssistantUnavailable(`Ollama respondió ${res.status}`);
  const data = await res.json();
  try {
    return JSON.parse(data.message?.content || '');
  } catch {
    throw new AssistantUnavailable('Respuesta inválida del modelo');
  }
}
