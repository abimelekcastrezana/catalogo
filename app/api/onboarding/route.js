import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { setOnboardingStatus } from '@/lib/services/onboardingService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Cambia el estado de los primeros pasos de la tienda de la sesión (nunca de otra).
export async function POST(request) {
  const session = await getUserSession();
  if (!session?.user?.vendorId || session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { status } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json(await setOnboardingStatus(session.user.vendorId, status));
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo guardar');
  }
}
