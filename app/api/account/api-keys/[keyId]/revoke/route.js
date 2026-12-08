import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { revokeApiKey } from '@/lib/services/apiKeyService';
import { serviceErrorResponse } from '@/lib/services/serviceError';
import { isUuid } from '@/app/lib/orders';

export async function POST(request, { params }) {
  const session = await getUserSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { keyId } = await params;
  if (!isUuid(keyId)) return NextResponse.json({ error: 'Key no encontrada.' }, { status: 404 });
  try {
    return NextResponse.json({ key: await revokeApiKey(session.user.id, keyId) });
  } catch (error) {
    return serviceErrorResponse(error, 'Error al revocar la key');
  }
}
