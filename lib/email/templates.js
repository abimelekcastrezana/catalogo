// Plantillas de correo. Los correos no entienden variables CSS: los colores van en hexadecimal y
// son los mismos tokens de app/globals.css (modo claro): fondo #FFF8F3, tinta #2B2B2B, acento #C24E18.
const BG = '#FFF8F3';
const INK = '#2B2B2B';
const MUTED = '#6B6259';
const ACCENT = '#C24E18';
const BORDER = '#EADFD6';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout({ title, body, footer }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title></head>
<body style="margin:0;padding:24px 12px;background:${BG};font-family:Nunito,Arial,Helvetica,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:2px solid ${BORDER};border-radius:24px">
<tr><td style="padding:28px 28px 8px;font-size:22px;font-weight:900;color:#F7861C">tiendatap</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:16px;line-height:1.5">${body}</td></tr>
</table>
<p style="max-width:480px;margin:16px auto 0;font-size:13px;line-height:1.5;color:${MUTED}">${footer}</p>
</td></tr></table></body></html>`;
}

const ignoreNote = 'Si no fuiste tú, ignora este correo: nadie puede entrar a tu cuenta sin él.';

function button(url, label) {
  return `<p style="margin:24px 0"><a href="${esc(url)}" style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:800;padding:14px 22px;border-radius:14px">${esc(label)}</a></p>
<p style="font-size:13px;color:${MUTED};word-break:break-all">Si el botón no funciona, copia este enlace: ${esc(url)}</p>`;
}

export function verifyEmailTemplate({ code }) {
  const subject = `${code} es tu código de TiendaTap`;
  const body = `<h1 style="margin:0 0 12px;font-size:22px">Confirma tu correo</h1>
<p style="margin:0">Escribe este código en TiendaTap para confirmar que este correo es tuyo:</p>
<p style="margin:20px 0;font-size:34px;font-weight:900;letter-spacing:8px;color:${INK}">${esc(code)}</p>
<p style="margin:0;color:${MUTED}">Vence en 15 minutos.</p>`;
  return {
    subject,
    html: layout({ title: subject, body, footer: ignoreNote }),
    text: `Tu código de TiendaTap es ${code}. Vence en 15 minutos.\n\n${ignoreNote}`,
  };
}

export function loginCodeTemplate({ code }) {
  const subject = `${code} es tu código para entrar a TiendaTap`;
  const body = `<h1 style="margin:0 0 12px;font-size:22px">Entra a tu tienda</h1>
<p style="margin:0">Escribe este código en TiendaTap para entrar sin contraseña:</p>
<p style="margin:20px 0;font-size:34px;font-weight:900;letter-spacing:8px;color:${INK}">${esc(code)}</p>
<p style="margin:0;color:${MUTED}">Sirve una sola vez y vence en 15 minutos.</p>`;
  return {
    subject,
    html: layout({ title: subject, body, footer: ignoreNote }),
    text: `Tu código para entrar a TiendaTap es ${code}. Sirve una vez y vence en 15 minutos.\n\n${ignoreNote}`,
  };
}

export function loginLinkTemplate({ url }) {
  const subject = 'Tu enlace para entrar a TiendaTap';
  const body = `<h1 style="margin:0 0 12px;font-size:22px">Entra a tu tienda</h1>
<p style="margin:0">Da clic en el botón para entrar sin contraseña. El enlace sirve una sola vez y vence en 15 minutos.</p>
${button(url, 'Entrar a TiendaTap')}`;
  return {
    subject,
    html: layout({ title: subject, body, footer: ignoreNote }),
    text: `Entra a TiendaTap con este enlace (sirve una vez, vence en 15 minutos):\n${url}\n\n${ignoreNote}`,
  };
}

export function resetPasswordTemplate({ url }) {
  const subject = 'Cambia tu contraseña de TiendaTap';
  const body = `<h1 style="margin:0 0 12px;font-size:22px">Nueva contraseña</h1>
<p style="margin:0">Pediste cambiar tu contraseña. Da clic en el botón para elegir una nueva. El enlace vence en 30 minutos.</p>
${button(url, 'Elegir contraseña nueva')}`;
  return {
    subject,
    html: layout({ title: subject, body, footer: 'Si no lo pediste, ignora este correo: tu contraseña sigue igual.' }),
    text: `Elige una contraseña nueva con este enlace (vence en 30 minutos):\n${url}\n\nSi no lo pediste, ignora este correo.`,
  };
}
