import { NextResponse } from 'next/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { requestLoginCode } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Pide un código de 6 dígitos para entrar sin contraseña. Responde igual exista o no la cuenta.
export async function POST(request) {
  const { email } = await request.json().catch(() => ({}));
  const clean = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!clean) return NextResponse.json({ error: 'Escribe tu correo.' }, { status: 400 });
  if (!allowRequest(`login-code:ip:${clientIp(request)}`, { limit: 6, windowMs: 600000 })
    || !allowRequest(`login-code:email:${clean}`, { limit: 3, windowMs: 600000 })) {
    return NextResponse.json({ error: 'Ya pediste varios códigos. Espera unos minutos.' }, { status: 429 });
  }
  try {
    await requestLoginCode(email);
  } catch (error) {
    return serviceErrorResponse(error, 'No se pudo mandar el código');
  }
  return NextResponse.json({ ok: true });
}
