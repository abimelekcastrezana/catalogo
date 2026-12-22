import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { allowRequest } from '@/lib/rate-limit';
import { changeUnverifiedEmail } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Corrige el correo (solo si aún no está verificado) y manda un código nuevo.
export async function POST(request) {
  const session = await getUserSession();
  if (!session?.user?.id) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 });
  if (!allowRequest(`verify-change:${session.user.id}`, { limit: 3, windowMs: 3600000 })) {
    return NextResponse.json({ error: 'Ya cambiaste tu correo varias veces. Intenta más tarde.' }, { status: 429 });
  }
  const { email } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json(await changeUnverifiedEmail(session.user.id, email));
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo cambiar el correo');
  }
}
