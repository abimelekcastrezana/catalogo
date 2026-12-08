// Servidor MCP (Streamable HTTP sin sesiones). Autenticación: "Authorization: Bearer tt_live_…".
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { authenticateRequest } from '@/lib/mcp/auth';
import { createMcpServer } from '@/lib/mcp/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BODY_BYTES = 512 * 1024;

const reply = (status, code, message, headers = {}) =>
  Response.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export async function POST(request) {
  const ctx = await authenticateRequest(request);
  if (!ctx) {
    if (!allowRequest(`mcp-auth:${clientIp(request)}`, { limit: 30, windowMs: 60000 })) {
      return reply(429, 'rate_limited', 'Demasiados intentos.');
    }
    return reply(401, 'unauthorized', 'API key inválida o revocada.', { 'WWW-Authenticate': 'Bearer' });
  }
  // El límite por llamada a herramientas lo aplica lib/tools; este frena el resto del protocolo.
  if (!allowRequest(`mcp:${ctx.actor.ref}`, { limit: 240, windowMs: 60000 })) {
    return reply(429, 'rate_limited', 'Demasiadas peticiones. Espera un momento.');
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return reply(413, 'too_large', 'Petición demasiado grande.');
  let parsedBody;
  try {
    parsedBody = JSON.parse(raw);
  } catch {
    return reply(400, 'invalid_arguments', 'JSON inválido.');
  }
  // Un lote JSON-RPC multiplicaría las llamadas de una sola petición.
  if (Array.isArray(parsedBody) && parsedBody.length > 20) return reply(400, 'invalid_arguments', 'Lote demasiado grande.');

  const server = createMcpServer(ctx);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request, { parsedBody });
}

const notAllowed = () => reply(405, 'method_not_allowed', 'Usa POST.', { Allow: 'POST' });
export const GET = notAllowed;
export const DELETE = notAllowed;
