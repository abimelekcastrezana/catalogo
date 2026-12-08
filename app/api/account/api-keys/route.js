// API keys del usuario con sesión. Una API key no puede usar estas rutas.
import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { listApiKeys, createApiKey } from '@/lib/services/apiKeyService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  const session = await getUserSession();
  if (!session) return json({ error: 'Unauthorized' }, 401);
  try {
    return json({ keys: await listApiKeys(session.user.id) });
  } catch (error) {
    return serviceErrorResponse(error, 'Error al cargar las keys');
  }
}

export async function POST(request) {
  const session = await getUserSession();
  if (!session) return json({ error: 'Unauthorized' }, 401);
  try {
    const body = await request.json().catch(() => ({}));
    return json(await createApiKey(session.user.id, body?.name), 201);
  } catch (error) {
    return serviceErrorResponse(error, 'Error al crear la key');
  }
}
