import 'server-only';

// Envío de correos transaccionales con Resend (API HTTP, sin dependencias).
// Variables: RESEND_API_KEY y EMAIL_FROM (p. ej. "TiendaTap <hola@tiendatap.com>", dominio verificado
// en Resend). Sin RESEND_API_KEY, fuera de producción el correo se imprime en la consola del
// servidor para poder probar en local; en producción se registra el error y no se envía.
const RESEND_URL = 'https://api.resend.com/emails';

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

// Devuelve { ok: true } o { ok: false, error }. Nunca lanza: un correo que no sale no debe tumbar
// el registro ni el inicio de sesión.
export async function sendEmail({ to, subject, html, text }) {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`\n[correo de prueba] Para: ${to}\nAsunto: ${subject}\n${text}\n`);
      return { ok: true, dev: true };
    }
    console.error('RESEND_API_KEY no está configurada: no se envió el correo', subject);
    return { ok: false, error: 'not_configured' };
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'TiendaTap <hola@tiendatap.com>', to: [to], subject, html, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      console.error('Resend rechazó el correo', res.status, (await res.text()).slice(0, 300));
      return { ok: false, error: 'rejected' };
    }
    return { ok: true };
  } catch (error) {
    console.error('No se pudo contactar a Resend', error?.message);
    return { ok: false, error: 'unreachable' };
  }
}
