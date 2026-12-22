import { NextResponse } from 'next/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { resetPassword } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Cambia la contraseña con el enlace del correo.
export async function POST(request) {
  if (!allowRequest(`pw-reset:${clientIp(request)}`, { limit: 10, windowMs: 600000 })) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera unos minutos.' }, { status: 429 });
  }
  const { token, password } = await request.json().catch(() => ({}));
  try {
    return NextResponse.json(await resetPassword(token, password));
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo cambiar la contraseña');
  }
}
