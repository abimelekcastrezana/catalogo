import { PLANS, VIDEO_PACK, VIDEO_PACK_SUMMARY, TAPI_SETUP_WEEKLY } from '@/app/lib/plans';

// Preguntas frecuentes de la home: se muestran en la página y van como FAQPage en los datos
// estructurados (buscadores y asistentes de IA). Solo lo que existe hoy: no prometer
// "sin comisiones" ni pagos con tarjeta (docs/PROJECT.md).
const { free, go } = PLANS;

export const HOME_FAQ = [
  {
    q: '¿Cuánto cuesta crear mi tienda en TiendaTap?',
    a: `Crear tu tienda es gratis. El plan ${free.label} incluye hasta ${free.maxProducts} productos con fotos y precio. El plan ${go.label} cuesta $${go.priceMxn} MXN al mes y trae productos sin límite, categorías, variantes, precio de mayoreo, descuentos y el tablero para administrar tus pedidos. Y si quieres darte a conocer, por $${VIDEO_PACK.priceMxn} MXN en un solo pago te hacemos ${VIDEO_PACK_SUMMARY}.`,
  },
  {
    q: '¿Cómo me llegan los pedidos?',
    a: 'Tus clientes eligen productos en tu tienda, arman su carrito y te mandan el pedido directo a tu WhatsApp, con la lista de productos, cantidades y total. Tú confirmas y cobras como siempre lo haces.',
  },
  {
    q: '¿Mis clientes tienen que descargar una app o crear una cuenta?',
    a: 'No. Tu tienda es una página web con su propio enlace (tiendatap.com/tu-negocio). Se abre desde cualquier celular o computadora, sin descargar nada y sin registrarse.',
  },
  {
    q: '¿Necesito saber de páginas web?',
    a: 'No. Te registras con tu correo y subes tus productos con foto y precio desde el celular. Si prefieres, Tapi, el asistente con inteligencia artificial de TiendaTap, te ayuda a armarla.',
  },
  {
    q: '¿Qué es Tapi?',
    a: `Tapi es el asistente con inteligencia artificial de TiendaTap. Le escribes qué vendes y a qué precio (“vendo tacos de pastor a 20”) y crea tus productos; también te pide las fotos para subirlas ahí mismo, te propone frases para tu tienda y te guía con lo que falta. No cambia nada sin que lo confirmes. Viene incluido en todos los planes: en tus primeras 2 semanas tienes ${TAPI_SETUP_WEEKLY} mensajes por semana para armar tu tienda completa; después, ${free.tapiWeekly} por semana en el gratis y ${go.tapiWeekly} en el Plan ${go.label}.`,
  },
  {
    q: '¿Dónde comparto mi tienda?',
    a: 'Donde ya vendes: en tus estados de WhatsApp, Facebook, Instagram, TikTok o con el código QR de tu tienda impreso en tu local o tus empaques. Además apareces en el directorio de tiendas de TiendaTap.',
  },
  {
    q: '¿Para qué tipo de negocios es?',
    a: 'Para negocios locales y emprendedores que venden por WhatsApp: comida, postres, abarrotes, belleza, ropa, flores y regalos, fiestas, servicios y más.',
  },
];
