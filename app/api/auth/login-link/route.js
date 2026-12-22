import { NextResponse } from 'next/server';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { requestLoginLink } from '@/lib/services/accountService';

// Pide un enlace para entrar sin contraseña. Responde igual exista o no la cuenta.
export async function POST(request) {
  const { email } = await request.json().catch(() => ({}));
  const clean = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!clean) return NextResponse.json({ error: 'Escribe tu correo.' }, { status: 400 });
  if (!allowRequest(`login-link:ip:${clientIp(request)}`, { limit: 5, windowMs: 600000 })
    || !allowRequest(`login-link:email:${clean}`, { limit: 3, windowMs: 600000 })) {
    return NextResponse.json({ error: 'Ya pediste varios enlaces. Espera unos minutos.' }, { status: 429 });
  }
  try {
    await requestLoginLink(email);
  } catch (error) {
    console.error('Error al pedir enlace de acceso', error);
  }
  return NextResponse.json({ ok: true });
}
