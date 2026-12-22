import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { allowRequest } from '@/lib/rate-limit';
import { confirmEmail } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Confirma el correo con el código de 6 dígitos.
export async function POST(request) {
  const session = await getUserSession();
  if (!session?.user?.id) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 });
  if (!allowRequest(`verify-check:${session.user.id}`, { limit: 10, windowMs: 600000 })) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
  }
  const { code } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json(await confirmEmail(session.user.id, code));
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo verificar el correo');
  }
}
