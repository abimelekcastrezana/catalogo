// La autenticación del MCP vive solo aquí (OAuth se agregaría en este archivo).
import { authenticateApiKey } from '@/lib/services/apiKeyService';
import { SITE_URL } from '@/app/lib/site';

// Devuelve el contexto de herramientas o null.
export async function authenticateRequest(request) {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') || '');
  const key = match && (await authenticateApiKey(match[1]));
  if (!key) return null;
  return {
    scope: key.vendorId ? 'vendor' : 'admin',
    vendorId: key.vendorId,
    actor: { type: 'api_key', ref: key.id, apiKeyId: key.id, userId: key.userId, label: key.name },
    baseUrl: SITE_URL,
  };
}
