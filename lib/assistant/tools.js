import 'server-only';
import db from '@/db/index.js';
import { ORDER_STATUSES } from '@/app/lib/order-status';
import { BUSINESS_TYPES, BUSINESS_TYPE_KEYS, getBusinessType } from '@/app/lib/business-types';

// Herramientas que ve Tapi. Son las MISMAS del MCP (lib/tools, mismo motor y mismas reglas) que usa
// un agente como Muse, pero menos y con menos campos: un modelo chico se equivoca menos con pocas
// opciones. Lo que llega se valida otra vez con el esquema completo de lib/tools antes de proponer y
// al ejecutar. Las de escritura nunca se ejecutan solas: se proponen y el usuario confirma.
// Además hay acciones de pantalla (abrir algo, pedir una foto) que hace el navegador.

const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const num = (description) => ({ type: 'number', description });

function fn(name, description, properties = {}, required = []) {
  return { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } };
}

export const UI_ACTIONS = {
  nuevo_producto: 'el formulario completo para crear un producto',
  compartir: 'el QR y el enlace para compartir la tienda',
  perfil: 'Perfil, con los datos de la tienda',
  categorias: 'la pestaña de categorías',
  pedidos: 'la pestaña de pedidos',
  planes: 'la página de planes',
};

// Las reglas del plan se imponen aquí (no basta con pedírselo al modelo).
export const destinosFor = ({ categoriesAllowed, ordersAllowed }) => Object.keys(UI_ACTIONS)
  .filter((k) => (categoriesAllowed || k !== 'categorias') && (ordersAllowed || k !== 'pedidos'));

export const READ_TOOLS = ['get_store', 'list_products', 'list_categories', 'list_orders', 'orders_summary'];
export const UPLOAD_TOOLS = ['request_product_photo', 'request_logo', 'show_slogan_options'];

export function toolDefinitions({ categoriesAllowed, ordersAllowed }) {
  const destinos = destinosFor({ categoriesAllowed, ordersAllowed });
  const tools = [
    fn('get_store', 'Ver los datos de la tienda: nombre, frase, logo, plan, límites y cuántos productos lleva.'),
    fn('update_store', 'Cambiar el nombre de la tienda, su frase corta (slogan), su giro o si está recibiendo pedidos.', {
      name: str('Nombre nuevo de la tienda.'),
      slogan: str('Frase corta que dice qué vende la tienda (máximo 255 letras).'),
      businessType: { type: 'string', enum: BUSINESS_TYPE_KEYS, description: `Giro del negocio: ${BUSINESS_TYPES.map((t) => `${t.key} = ${t.description}`).join('; ')}.` },
      isOnline: { type: 'boolean', description: 'false = deja de recibir pedidos.' },
    }),
    fn('list_products', 'Ver los productos de la tienda (con búsqueda opcional por nombre). Dice cuántas fotos tiene cada uno.', {
      search: str('Texto a buscar en el nombre.'),
    }),
    fn('create_product', 'Crear un producto con nombre y precio. Después pide su foto con request_product_photo.', {
      name: str('Nombre del producto.'),
      price: num('Precio en pesos, solo el número. Pregúntalo si el usuario no lo dijo.'),
      description: str('Descripción corta.'),
      ...(categoriesAllowed && { categoryId: str('Id de la categoría (de list_categories).') }),
    }, ['name', 'price']),
    fn('update_product', 'Cambiar nombre, precio, descripción o visibilidad de un producto existente.', {
      productId: str('Id del producto (de list_products).'),
      name: str('Nombre nuevo.'),
      price: num('Precio nuevo en pesos.'),
      description: str('Descripción nueva.'),
      visible: { type: 'boolean', description: 'false = ocultarlo de la tienda.' },
      ...(categoriesAllowed && { categoryId: str('Id de la categoría.') }),
    }, ['productId']),
    fn('duplicate_product', 'Copiar un producto con sus fotos (la copia queda oculta para editarla).', {
      productId: str('Id del producto a copiar.'),
    }, ['productId']),
    fn('request_product_photo', 'Mostrarle al usuario un botón para subir la foto de un producto (desde su celular o compu).', {
      product: str('Nombre del producto, tal como está en la tienda.'),
    }, ['product']),
    fn('request_logo', 'Mostrarle al usuario un botón para subir el logo de su tienda.'),
    fn('show_slogan_options', 'Mostrarle al usuario 3 frases para su tienda (según lo que vende) para que elija una o escriba la suya.'),
    fn('open_panel', 'Abrir una parte del panel para el usuario (no cambia datos).', {
      destino: { type: 'string', enum: destinos, description: destinos.map((k) => `${k}: ${UI_ACTIONS[k]}`).join('; ') },
    }, ['destino']),
  ];
  if (categoriesAllowed) {
    tools.push(
      fn('list_categories', 'Ver las categorías de la tienda.'),
      fn('create_category', 'Crear una categoría.', { name: str('Nombre de la categoría.') }, ['name']),
      fn('update_category', 'Cambiar el nombre de una categoría.', { categoryId: str('Id de la categoría.'), name: str('Nombre nuevo.') }, ['categoryId', 'name']),
    );
  }
  if (ordersAllowed) {
    tools.push(
      fn('orders_summary', 'Resumen de pedidos y ventas: cuántos hay por estado, ventas del periodo y los más vendidos.', {
        period: { type: 'string', enum: ['today', 'yesterday', 'last_7_days', 'last_30_days', 'this_month'], description: 'Periodo; por defecto last_30_days.' },
      }),
      fn('list_orders', 'Ver pedidos recientes (filtra por estado o busca por cliente o número).', {
        status: { type: 'string', enum: ORDER_STATUSES },
        search: str('Número de pedido, nombre o teléfono del cliente.'),
      }),
      fn('update_order', `Cambiar el estado de un pedido (${ORDER_STATUSES.join(', ')}).`, {
        number: num('Número visible del pedido, p. ej. 12.'),
        status: { type: 'string', enum: ORDER_STATUSES },
      }, ['number', 'status']),
    );
  }
  return tools;
}

const ALLOWED_ARGS = {
  get_store: [], list_products: ['search'], list_categories: [],
  update_store: ['name', 'slogan', 'businessType', 'isOnline'],
  create_product: ['name', 'price', 'description', 'categoryId'],
  update_product: ['productId', 'name', 'price', 'description', 'visible', 'categoryId'],
  duplicate_product: ['productId'],
  create_category: ['name'], update_category: ['categoryId', 'name'],
  orders_summary: ['period'], list_orders: ['status', 'search'], update_order: ['number', 'status'],
  request_product_photo: ['product', 'productId'], request_logo: [], show_slogan_options: [],
  open_panel: ['destino'],
};

export const isKnownTool = (name) => Object.hasOwn(ALLOWED_ARGS, name);

// Deja solo los campos permitidos y corrige tipos típicos de un modelo chico ("350" → 350).
export function cleanArgs(name, raw) {
  const args = typeof raw === 'string' ? safeJson(raw) : raw || {};
  const out = {};
  for (const key of ALLOWED_ARGS[name] || []) {
    let value = args[key];
    if (value === undefined || value === null || value === '') continue;
    if ((key === 'price' || key === 'number') && typeof value === 'string') value = Number(value.replace(/[$,#\s]/g, ''));
    if ((key === 'visible' || key === 'isOnline') && typeof value === 'string') value = value === 'true';
    out[key] = value;
  }
  if (name === 'list_products') out.pageSize = 30;
  if (name === 'list_orders') out.pageSize = 10;
  return out;
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return {}; }
}

// Resultados resumidos para el modelo (sin fotos ni campos que no usa).
export function compactResult(name, data) {
  if (!data) return data;
  if (name === 'list_products') {
    return {
      total: data.matching,
      products: data.products.map((p) => ({ productId: p.productId, name: p.name, price: p.price, category: p.category, visible: p.visible, photos: p.photos.length })),
    };
  }
  if (name === 'list_orders') {
    return {
      total: data.matching,
      byStatus: data.ordersByStatusNow,
      orders: data.orders.map((o) => ({ number: o.number, status: o.status, customer: o.customerName ?? o.customer?.name, total: o.total, createdAt: o.createdAt })),
    };
  }
  if (name === 'get_store') {
    const { storeId, logoUrl, ...rest } = data;
    return { ...rest, hasLogo: Boolean(logoUrl) };
  }
  if (data.product) {
    const p = data.product;
    return { product: { productId: p.productId, name: p.name, price: p.price, description: p.description, visible: p.visible, photos: p.photos.length } };
  }
  return data;
}

const money = (n) => `$${Number(n).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;
const quote = (s) => `«${String(s).slice(0, 80)}»`;

// Texto para la tarjeta de confirmación. Muestra el antes y el después del precio para que nadie
// cambie un precio sin verlo.
export async function describeCall(vendorId, { name, args }) {
  switch (name) {
    case 'create_product':
      return `Crear el producto ${quote(args.name)} a ${money(args.price)}${args.description ? ` con la descripción ${quote(args.description)}` : ''}`;
    case 'update_product': {
      const current = await db.Product.findOne({ where: { id: args.productId, vendorId }, attributes: ['name', 'price'] });
      const label = current ? quote(current.name) : 'el producto';
      const parts = [];
      if (args.name !== undefined) parts.push(`nombre a ${quote(args.name)}`);
      if (args.price !== undefined) parts.push(`precio de ${current ? money(current.price) : '?'} a ${money(args.price)}`);
      if (args.description !== undefined) parts.push(`descripción: ${quote(args.description)}`);
      if (args.visible !== undefined) parts.push(args.visible ? 'mostrarlo en la tienda' : 'ocultarlo de la tienda');
      if (args.categoryId !== undefined) parts.push('categoría');
      return `Cambiar ${label}: ${parts.join(', ') || 'sin cambios'}`;
    }
    case 'duplicate_product': {
      const current = await db.Product.findOne({ where: { id: args.productId, vendorId }, attributes: ['name'] });
      return `Duplicar ${current ? quote(current.name) : 'el producto'} (la copia queda oculta)`;
    }
    case 'create_category':
      return `Crear la categoría ${quote(args.name)}`;
    case 'update_category': {
      const current = await db.Category.findOne({ where: { id: args.categoryId, vendorId }, attributes: ['name'] });
      return `Renombrar la categoría ${current ? quote(current.name) : ''} a ${quote(args.name)}`;
    }
    case 'update_store': {
      const parts = [];
      if (args.name !== undefined) parts.push(`nombre de la tienda a ${quote(args.name)}`);
      if (args.slogan !== undefined) parts.push(`frase de la tienda a ${quote(args.slogan)}`);
      if (args.businessType !== undefined) parts.push(`giro a ${quote(getBusinessType(args.businessType)?.label || args.businessType)}`);
      if (args.isOnline !== undefined) parts.push(args.isOnline ? 'volver a recibir pedidos' : 'dejar de recibir pedidos');
      return `Cambiar ${parts.join(', ')}`;
    }
    case 'update_order':
      return `Cambiar el pedido #${args.number} a ${quote(args.status)}${args.status === 'cancelado' ? ' (se le avisa al cliente que se canceló)' : ''}`;
    default:
      return name;
  }
}
