import { Op } from 'sequelize';
import db from '@/db/index.js';
import { PLANS, VIDEO_PACK, VIDEO_PACK_SUMMARY, TAPI_SETUP_WEEKLY } from '@/app/lib/plans';
import { SITE_URL, SITE_NAME, HIDDEN_SLUGS } from '@/app/lib/site';
import { BUSINESS_TYPES } from '@/app/lib/business-types';
import { locationLabel } from '@/app/lib/countries';
import { HOME_FAQ } from '@/app/lib/home-faq';

// Se arma en cada request: incluye el directorio de tiendas (la BD no está disponible en el build).
export const dynamic = 'force-dynamic';

const MAX_STORES = 300;

// Tiendas reales agrupadas por giro, para que un asistente pueda recomendar una ("¿dónde pido
// pasteles en Pachuca?"). Sin las de demostración ni las ocultas.
async function directorySection() {
  const vendors = await db.Vendor.findAll({
    where: { isActive: true, slug: { [Op.notIn]: HIDDEN_SLUGS }, name: { [Op.notILike]: '%demo%' } },
    attributes: ['name', 'slug', 'slogan', 'businessType', 'country', 'state', 'city'],
    order: [['name', 'ASC']],
    limit: MAX_STORES,
    raw: true,
  });
  const line = (v) => {
    // Frase en una línea y corta: la escribe el vendedor.
    const slogan = (v.slogan || '').replace(/\s+/g, ' ').trim();
    const short = slogan.length > 140 ? `${slogan.slice(0, 139).trim()}…` : slogan;
    const extra = [short.replace(/[.!]+$/, ''), locationLabel(v)].filter(Boolean).join('. ');
    return `- [${v.name.trim()}](${SITE_URL}/${v.slug})${extra ? `: ${extra}` : ''}`;
  };
  const groups = BUSINESS_TYPES
    .filter((t) => t.key !== 'otro')
    .map((t) => ({ label: t.label, items: vendors.filter((v) => v.businessType === t.key) }));
  // Al final, las de giro "otro" y las que aún no eligen giro.
  groups.push({ label: 'Otras tiendas', items: vendors.filter((v) => !v.businessType || v.businessType === 'otro') });
  return groups
    .filter((g) => g.items.length)
    .map((g) => `### ${g.label}\n\n${g.items.map(line).join('\n')}`)
    .join('\n\n');
}

// Resumen de TiendaTap para asistentes de IA (formato llms.txt). Los planes salen de app/lib/plans.js.
// No prometer "sin comisiones": se planean comisiones para pagos in-app (docs/PROJECT.md).
export async function GET() {
  const { free, go } = PLANS;
  const directory = await directorySection();
  const body = `# ${SITE_NAME}

> ${SITE_NAME} es una plataforma mexicana para crear la tienda en línea (catálogo digital) de un negocio local de forma gratuita. El negocio sube sus productos con fotos y precios, comparte su enlace (${SITE_URL}/nombre-del-negocio) y sus clientes arman un carrito y envían el pedido directo al WhatsApp del negocio. No requiere apps ni conocimientos de páginas web.

## Para quién es

- Negocios locales y emprendedores en México que venden por WhatsApp y redes sociales: comida, belleza, ropa, regalos, servicios, hogar y más.
- Quien busca crear una tienda en línea gratis o un catálogo digital con pedidos por WhatsApp.

## Planes (precios en pesos mexicanos)

- Plan ${free.label} (gratis): hasta ${free.maxProducts} productos; cada producto con 2 fotos, nombre, descripción corta y precio; sin categorías.
- Plan ${go.label} ($${go.priceMxn} MXN al mes): productos y categorías sin límite, variantes, precio de mayoreo, etiquetas, descuentos y tablero de pedidos.
- Video de tu tienda (opcional): $${VIDEO_PACK.priceMxn} MXN en un solo pago; ${VIDEO_PACK_SUMMARY}.

## Funciones

- Tienda pública con enlace propio, buscador, categorías y carrito.
- Pedidos enviados al WhatsApp del negocio con el detalle de productos.
- Directorio de tiendas en la página principal, con filtros por giro (tipo de negocio) y estado.
- Panel para que el negocio administre productos, categorías y la información de su tienda.
- Tapi, asistente con inteligencia artificial incluido en todos los planes (las primeras 2 semanas, ${TAPI_SETUP_WEEKLY} mensajes por semana para armar la tienda; después Free: ${PLANS.free.tapiWeekly} por semana y Go: ${PLANS.go.tapiWeekly}): el negocio le escribe qué vende y a qué precio y Tapi crea los productos, pide las fotos, propone frases para la tienda y guía la configuración. Todo cambio se confirma antes de aplicarse.

## Giros de negocio del directorio

${BUSINESS_TYPES.filter((t) => t.key !== 'otro').map((t) => `- ${t.label}: ${t.description.toLowerCase()}.`).join('\n')}

## Preguntas frecuentes

${HOME_FAQ.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}

## Soluciones a medida

Servicio aparte de la plataforma: integración de pagos (Mercado Pago, Stripe), asistentes de inteligencia artificial por WhatsApp, agentes, MCPs, ERP con Odoo, sistemas empresariales a medida, apps de escritorio y alojamiento. Se agenda una llamada para cotizar.

## Enlaces

- [Inicio y directorio de tiendas](${SITE_URL}/)
- [Planes y precios](${SITE_URL}/planes)
- [Desarrollo de software a medida](${SITE_URL}/software-a-medida)
- [Crear una tienda gratis](${SITE_URL}/register)

## Tiendas en TiendaTap

Cada tienda tiene su catálogo con precios y recibe pedidos por WhatsApp.

${directory}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
