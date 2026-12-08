// Keys activas de las tiendas. Revocar usa /api/account/api-keys/[keyId]/revoke.
import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { listVendorApiKeys } from '@/lib/services/apiKeyService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export async function GET() {
  const session = await getUserSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json({ keys: await listVendorApiKeys(session.user.id) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return serviceErrorResponse(error, 'Error al cargar las keys');
  }
}
