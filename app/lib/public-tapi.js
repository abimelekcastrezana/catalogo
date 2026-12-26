import { PLANS, VIDEO_PACK, VIDEO_PACK_SUMMARY } from '@/app/lib/plans';
import { HOME_FAQ } from '@/app/lib/home-faq';

// Tapi público (chat de la home): lo que NO depende del modelo. Puro (servidor y cliente).
//   - Preguntas comunes con respuesta fija (botones): contestan al instante y nunca se equivocan.
//   - Si Tapi está ocupado o apagado, lo que escribió el visitante se compara con estas preguntas
//     por palabras clave y se contesta con la más parecida.

const { go } = PLANS;
const faq = (start) => HOME_FAQ.find((f) => f.q.startsWith(start))?.a || '';

export const PUBLIC_TAPI_GREETING =
  '¡Hola! Soy Tapi, el asistente con inteligencia artificial de TiendaTap. Pregúntame lo que quieras sobre crear tu tienda en línea. Cuando crees tu cuenta, adentro te ayudo a armarla paso a paso.';

// El objetivo del chat: que se registre. Adentro, su propio Tapi le arma la tienda.
export const REGISTER_NUDGE = 'Crea tu cuenta gratis y adentro te ayudo a armar tu tienda paso a paso.';

export const QUICK_QUESTIONS = [
  {
    key: 'precio',
    label: '¿Cuánto cuesta?',
    answer: faq('¿Cuánto cuesta'),
    words: ['cuanto', 'cuesta', 'precio', 'costo', 'cobran', 'gratis', 'pagar', 'pago', 'plan', 'planes', 'mensualidad'],
  },
  {
    key: 'video',
    label: '¿Me hacen un video?',
    answer: `Sí. Tú armas tu tienda gratis con Tapi y, por $${VIDEO_PACK.priceMxn} MXN en un solo pago, te hacemos ${VIDEO_PACK_SUMMARY}. Escríbenos por WhatsApp con el enlace de tu tienda.`,
    words: ['video', 'videos', 'reel', 'reels', 'tiktok', 'redes', 'anuncio', 'publicidad', 'promocion', VIDEO_PACK.priceMxn.toString()],
  },
  {
    key: 'pedidos',
    label: '¿Cómo me llegan los pedidos?',
    answer: faq('¿Cómo me llegan'),
    words: ['pedido', 'pedidos', 'llega', 'llegan', 'orden', 'ordenes', 'whatsapp', 'carrito', 'cobro', 'cobrar'],
  },
  {
    key: 'go',
    label: `¿Qué incluye el Plan ${go.label}?`,
    answer: `El Plan ${go.label} cuesta $${go.priceMxn} MXN al mes: productos y categorías sin límite, variantes, precio de mayoreo, descuentos y el tablero para administrar tus pedidos. Se activa por WhatsApp y pagas por transferencia.`,
    words: [go.label.toLowerCase(), String(go.priceMxn), 'tablero', 'ilimitado', 'limite', 'mas productos', 'variantes', 'mayoreo'],
  },
  {
    key: 'tapi',
    label: '¿Qué haces tú, Tapi?',
    answer: faq('¿Qué es Tapi'),
    words: ['tapi', 'ia', 'inteligencia', 'asistente', 'robot', 'bot'],
  },
  {
    key: 'app',
    label: '¿Mis clientes descargan algo?',
    answer: faq('¿Mis clientes'),
    words: ['descargar', 'descargan', 'app', 'aplicacion', 'cuenta', 'registrarse'],
  },
  {
    key: 'compartir',
    label: '¿Dónde la comparto?',
    answer: faq('¿Dónde comparto'),
    words: ['compartir', 'comparto', 'redes', 'facebook', 'instagram', 'tiktok', 'qr', 'enlace', 'link'],
  },
  {
    key: 'negocios',
    label: '¿Sirve para mi negocio?',
    answer: faq('¿Para qué tipo'),
    words: ['tipo', 'negocio', 'giro', 'vendo', 'sirve', 'restaurante', 'comida', 'ropa', 'belleza'],
  },
];

// Botones de las preguntas que se muestran (las 4 más comunes).
export const QUICK_BUTTONS = QUICK_QUESTIONS.slice(0, 4);

const plain = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// La pregunta común más parecida a lo que escribió el visitante, o null.
export function matchQuestion(text) {
  const t = ` ${plain(text).replace(/[^a-z0-9ñ ]/g, ' ')} `;
  let best = null;
  let bestScore = 0;
  for (const q of QUICK_QUESTIONS) {
    const score = q.words.filter((w) => t.includes(` ${plain(w)}`)).length;
    if (score > bestScore) { best = q; bestScore = score; }
  }
  return best;
}

// Mensajes ya escritos para el WhatsApp de TiendaTap.
export const WHATSAPP_TEXT = {
  video: `Hola, quiero el video de mi tienda de TiendaTap ($${VIDEO_PACK.priceMxn})`,
  go: `Hola, quiero el Plan ${go.label} de TiendaTap`,
  duda: 'Hola, tengo una duda sobre TiendaTap',
};

export function whatsappHref(phone, kind = 'duda') {
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(WHATSAPP_TEXT[kind])}` : '/planes';
}

// Límites del chat público (se aplican en el servidor; aquí para que la interfaz los conozca).
export const PUBLIC_TAPI_MAX_CHARS = 500;

// La portada abre el chat con este evento (botón "Pregúntale a Tapi").
export const OPEN_PUBLIC_TAPI_EVENT = 'tiendatap:open-public-tapi';
// Después de tantas preguntas en la misma visita, Tapi cierra invitando a registrarse.
export const PUBLIC_TAPI_SOFT_LIMIT = 10;
