import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { allowRequest } from '@/lib/rate-limit';
import { sendVerificationCode } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Manda (o reenvía) el código de 6 dígitos al correo de la cuenta con sesión.
export async function POST() {
  const session = await getUserSession();
  if (!session?.user?.id) return NextResponse.json({ error: 'Inicia sesión' }, { status: 401 });

  const key = `verify-send:${session.user.id}`;
  if (!allowRequest(`${key}:min`, { limit: 1, windowMs: 45000 })) {
    return NextResponse.json({ error: 'Espera unos segundos antes de pedir otro código.' }, { status: 429 });
  }
  if (!allowRequest(`${key}:hour`, { limit: 6, windowMs: 3600000 })) {
    return NextResponse.json({ error: 'Ya pediste varios códigos. Intenta más tarde.' }, { status: 429 });
  }
  try {
    return NextResponse.json(await sendVerificationCode(session.user.id));
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo enviar el código');
  }
}
