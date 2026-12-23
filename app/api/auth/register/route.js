import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { DEFAULT_COUNTRY } from '@/app/lib/countries';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { createStore } from '@/lib/services/vendorService';
import { MIN_PASSWORD_LENGTH, sendVerificationCode, issueSignupToken } from '@/lib/services/accountService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

// Registro público: mismo motor que el admin (createStore) con origen 'self'. Solo se toman los
// campos del formulario; el plan, la fecha y el origen NUNCA salen del body.
// Sin contraseña: se entra con código al correo. Si alguien la manda (versión vieja de la página),
// se respeta. La cuenta sin contraseña guarda una al azar que nadie conoce.
export async function POST(request) {
  if (!allowRequest(`register:${clientIp(request)}`, { limit: 10, windowMs: 3600000 })) {
    return NextResponse.json({ error: 'Demasiados registros desde esta conexión. Intenta más tarde.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const { email, password, vendorName, slug, whatsappPhone, country = DEFAULT_COUNTRY } = body;

  if (!email || !vendorName || !slug || !whatsappPhone) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  if (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH)) {
    return NextResponse.json({ error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` }, { status: 400 });
  }

  try {
    const { vendor, user } = await createStore(
      { email, password: password || crypto.randomBytes(32).toString('base64url'), name: vendorName, slug, whatsappPhone, country },
      { source: 'self' },
    );

    // El código sale de una vez; si el correo falla, la cuenta queda creada y puede reenviarlo.
    sendVerificationCode(user.id).catch((error) => console.error('No se envió el código de verificación', error?.message));

    return NextResponse.json({
      // Para abrir la sesión de una vez (sirve una sola vez y vence en 5 minutos).
      signupToken: await issueSignupToken(user.id),
      user: { id: user.id, email: user.email, vendorId: vendor.id },
      vendor: { id: vendor.id, slug: vendor.slug, name: vendor.name },
    }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, 'Server error creating account');
  }
}
