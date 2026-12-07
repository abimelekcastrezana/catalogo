// Reglas puras de los pedidos. Las usan el carrito (cliente) y orderService (servidor).

export const ORDER_MAX_LINES = 50;
export const ORDER_MAX_QUANTITY = 999;
export const ORDER_MAX_LENGTHS = {
  customerName: 120,
  customerPhone: 30,
  label: 80,
  address: 300,
  addressRef: 300,
  note: 500,
  vendorNote: 2000,
};
export const ORDERS_PAGE_SIZE = 20;

// Edición por el cliente (sin sesión: la autoriza conocer el clientOrderId).
// Solo mientras la tienda no haya avanzado el pedido más allá de "confirmado": confirmar es solo
// "ya hablé con el cliente" y es cuando más se le olvida algo; al editar un confirmado vuelve a
// "nuevo" para que el vendedor lo revise otra vez. Desde "preparando" ya se está armando: no.
export const ORDER_CLIENT_EDITABLE_STATUSES = ['nuevo', 'confirmado'];
export const ORDER_MAX_EDITS = 20;
export const ORDER_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const ORDER_EDIT_WINDOW_HOURS = 24;

// El renglón del carrito codifica qué pidió el cliente en su id (los UUID no llevan "_"):
//   <productId>  |  <productId>_variant_<variantId>  — con sufijo "_lot" si es mayoreo.
// Devuelve { productId, variantId, wholesale } para mandarlo a la API.
export function parseCartItemId(cartId) {
  let rest = String(cartId || '');
  const wholesale = rest.endsWith('_lot');
  if (wholesale) rest = rest.slice(0, -'_lot'.length);
  const [productId, variantId] = rest.split('_variant_');
  return { productId, variantId: variantId || null, wholesale };
}

// Cuerpo de la petición POST a partir del carrito. NO se manda ningún precio: el servidor los
// recalcula desde la BD.
export function cartToOrderItems(cart) {
  return cart.map((item) => ({ ...parseCartItemId(item.id), quantity: item.quantity }));
}

// Quita caracteres de control y espacios sobrantes; recorta al máximo. Devuelve '' si no es texto.
export function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

// Igual que cleanText pero conserva los saltos de línea (notas internas del vendedor).
export function cleanMultiline(value, max) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

// Teléfono: solo dígitos, espacios y + - ( ). Devuelve '' si no parece un número.
export function cleanPhone(value) {
  const text = cleanText(value, ORDER_MAX_LENGTHS.customerPhone).replace(/[^0-9+\-() ]/g, '').trim();
  return text.replace(/\D/g, '').length >= 7 ? text : '';
}

// Enlace wa.me a un teléfono capturado por el cliente. Con "+" se respeta la lada escrita; sin ella
// se antepone la del país de la tienda (defaultDial, p. ej. "+52"), salvo que ya la traiga.
export function whatsappLink(phone, defaultDial = '') {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) return null;
  const dial = String(defaultDial || '').replace(/\D/g, '');
  const needsDial = !raw.startsWith('+') && dial && !(digits.startsWith(dial) && digits.length > 10);
  return `https://wa.me/${needsDial ? dial : ''}${digits}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}
