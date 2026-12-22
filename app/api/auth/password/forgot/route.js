import { NextResponse } from 'next/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { requestPasswordReset } from '@/lib/services/accountService';

// Pide el enlace para cambiar la contraseña. Responde igual exista o no la cuenta.
export async function POST(request) {
  const { email } = await request.json().catch(() => ({}));
  const clean = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!clean) return NextResponse.json({ error: 'Escribe tu correo.' }, { status: 400 });
  if (!allowRequest(`pw-forgot:ip:${clientIp(request)}`, { limit: 5, windowMs: 600000 })
    || !allowRequest(`pw-forgot:email:${clean}`, { limit: 3, windowMs: 600000 })) {
    return NextResponse.json({ error: 'Ya pediste varios enlaces. Espera unos minutos.' }, { status: 429 });
  }
  try {
    await requestPasswordReset(email);
  } catch (error) {
    console.error('Error al pedir cambio de contraseña', error);
  }
  return NextResponse.json({ ok: true });
}
