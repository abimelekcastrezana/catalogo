// Subida de una foto con un link temporal de un solo uso (sin sesión: autoriza el token).
import { NextResponse } from 'next/server';
import { assertUploadSize } from '@/lib/services/imageService';
import { consumeUploadLink } from '@/lib/tools/uploadLinks';
import { toToolError } from '@/lib/tools/errors';
import { allowRequest, clientIp } from '@/lib/rate-limit';

export const maxDuration = 60;

export async function POST(request, { params }) {
  if (!allowRequest(`upload-link:${clientIp(request)}`, { limit: 20, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Demasiados intentos. Espera un momento.' }, { status: 429 });
  }
  const { token } = await params;
  try {
    assertUploadSize(request);
    const form = await request.formData();
    return NextResponse.json(await consumeUploadLink(token, form.get('image')));
  } catch (error) {
    const { code, message } = toToolError(error);
    const status = code === 'internal_error' ? 500 : code === 'link_expired' ? 410 : 400;
    return NextResponse.json({ error: message === 'No file provided' ? 'Elige una foto.' : message }, { status });
  }
}
