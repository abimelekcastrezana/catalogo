import { PLANS, SETUP_PRICE_MXN } from '@/app/lib/plans';
import { SITE_URL, SITE_NAME } from '@/app/lib/site';

// Resumen de TiendaTap para asistentes de IA (formato llms.txt). Los planes salen de app/lib/plans.js.
// No prometer "sin comisiones": se planean comisiones para pagos in-app (docs/PROJECT.md).
export function GET() {
  const { free, go } = PLANS;
  const body = `# ${SITE_NAME}

> ${SITE_NAME} es una plataforma mexicana para crear la tienda en línea (catálogo digital) de un negocio local de forma gratuita. El negocio sube sus productos con fotos y precios, comparte su enlace (${SITE_URL}/nombre-del-negocio) y sus clientes arman un carrito y envían el pedido directo al WhatsApp del negocio. No requiere apps ni conocimientos de páginas web.

## Para quién es

- Negocios locales y emprendedores en México que venden por WhatsApp y redes sociales: comida, belleza, ropa, regalos, servicios, hogar y más.
- Quien busca crear una tienda en línea gratis o un catálogo digital con pedidos por WhatsApp.

## Planes (precios en pesos mexicanos)

- Plan ${free.label} (gratis): hasta ${free.maxProducts} productos; cada producto con 2 fotos, nombre, descripción corta y precio; sin categorías.
- Plan ${go.label} ($${go.priceMxn} MXN al mes): productos y categorías sin límite, variantes, precio de mayoreo, etiquetas, descuentos y tablero de pedidos.
- Armado de la tienda (opcional): $${SETUP_PRICE_MXN} MXN una sola vez.

## Funciones

- Tienda pública con enlace propio, buscador, categorías y carrito.
- Pedidos enviados al WhatsApp del negocio con el detalle de productos.
- Directorio de tiendas por estado en la página principal.
- Panel para que el negocio administre productos, categorías y la información de su tienda.

## Soluciones a medida

Servicio aparte de la plataforma: integración de pagos (Mercado Pago, Stripe), asistentes de inteligencia artificial por WhatsApp, agentes, MCPs, ERP con Odoo, sistemas empresariales a medida, apps de escritorio y alojamiento. Se agenda una llamada para cotizar.

## Enlaces

- [Inicio y directorio de tiendas](${SITE_URL}/)
- [Planes y precios](${SITE_URL}/planes)
- [Desarrollo de software a medida](${SITE_URL}/software-a-medida)
- [Crear una tienda gratis](${SITE_URL}/register)
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
