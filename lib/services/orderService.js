import { Op, QueryTypes, UniqueConstraintError, fn, col, literal, where as sqlWhere } from 'sequelize';
import db from '@/db/index.js';
import { ServiceError } from './serviceError';
import { getPlan, productForPublicPlan } from '@/app/lib/plans';
import { visibleProductIds } from '@/lib/plan-limits';
import { discountFor, itemUnitPrice } from '@/app/lib/pricing';
import { wholesaleUnitLabel, withSortedRelations } from '@/app/lib/products';
import { ORDER_STATUSES, DEFAULT_ORDER_STATUS, isOrderStatus } from '@/app/lib/order-status';
import {
  ORDER_MAX_LINES,
  ORDER_MAX_QUANTITY,
  ORDER_MAX_LENGTHS,
  ORDERS_PAGE_SIZE,
  ORDER_CLIENT_EDITABLE_STATUSES,
  ORDER_MAX_EDITS,
  ORDER_EDIT_WINDOW_MS,
  ORDER_EDIT_WINDOW_HOURS,
  cleanText,
  cleanMultiline,
  cleanPhone,
  isUuid,
} from '@/app/lib/orders';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const num = (v) => (v === null || v === undefined ? v : Number(v));

// ───────────────────────── Crear pedido (público, sin sesión) ─────────────────────────

// Busca la tienda por id o por slug (el carrito público solo conoce el slug).
async function findVendorByRef(ref) {
  if (typeof ref !== 'string' || !ref || ref.length > 100) return null;
  return isUuid(ref) ? db.Vendor.findByPk(ref) : db.Vendor.findOne({ where: { slug: ref } });
}

// Valida y normaliza las líneas pedidas por el cliente. NO lee precios: solo qué y cuánto.
function parseLines(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new ServiceError(400, 'El pedido no tiene productos.');
  }
  if (rawItems.length > ORDER_MAX_LINES) {
    throw new ServiceError(400, `Un pedido admite hasta ${ORDER_MAX_LINES} productos.`);
  }
  const merged = new Map();
  for (const raw of rawItems) {
    const productId = raw?.productId;
    const variantId = raw?.variantId || null;
    const quantity = raw?.quantity;
    if (!isUuid(productId) || (variantId !== null && !isUuid(variantId))) {
      throw new ServiceError(400, 'Producto inválido.');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > ORDER_MAX_QUANTITY) {
      throw new ServiceError(400, `La cantidad debe ser un entero entre 1 y ${ORDER_MAX_QUANTITY}.`);
    }
    const wholesale = raw?.wholesale === true;
    const key = `${productId}|${variantId || ''}|${wholesale}`;
    const prev = merged.get(key);
    const total = (prev?.quantity || 0) + quantity;
    if (total > ORDER_MAX_QUANTITY) {
      throw new ServiceError(400, `La cantidad debe ser un entero entre 1 y ${ORDER_MAX_QUANTITY}.`);
    }
    merged.set(key, { productId, variantId, wholesale, quantity: total });
  }
  return [...merged.values()];
}

// Recalcula cada renglón desde la BD con las mismas reglas que la tienda pública:
// producto activo de ESTA tienda, visible según el plan, precio de la variante o del mayoreo,
// descuento de pricing.js. Todo precio que mande el cliente se ignora.
async function priceLines(vendor, lines) {
  const plan = getPlan(vendor.plan);
  const productIds = [...new Set(lines.map((l) => l.productId))];
  const [models, visibleIds] = await Promise.all([
    db.Product.findAll({
      where: { id: { [Op.in]: productIds }, vendorId: vendor.id, isActive: true },
      include: [{ model: db.ProductVariant }],
    }),
    visibleProductIds(vendor.id, plan),
  ]);
  const visible = visibleIds ? new Set(visibleIds) : null;
  const products = new Map();
  for (const model of models) {
    if (visible && !visible.has(model.id)) continue;
    const plain = productForPublicPlan(plan, withSortedRelations(model.get({ plain: true })));
    products.set(plain.id, plain);
  }

  const unavailable = () => new ServiceError(422, 'Alguno de los productos ya no está disponible. Revisa tu carrito.');

  return lines.map((line, position) => {
    const product = products.get(line.productId);
    if (!product) throw unavailable();

    const variants = product.ProductVariants || [];
    let variant = null;
    if (variants.length > 0) {
      variant = variants.find((v) => v.id === line.variantId);
      if (!variant) throw unavailable(); // con variantes (o suscripción) hay que elegir una válida
    } else if (line.variantId) {
      throw unavailable();
    }

    let listPrice;
    let lotSize = null;
    const labelParts = [];
    if (variant) labelParts.push(variant.name);
    if (line.wholesale) {
      const wholesalePrice = Number(product.wholesalePrice);
      if (!(wholesalePrice > 0)) throw unavailable();
      lotSize = product.wholesaleMinQty || 1;
      listPrice = round2(wholesalePrice * lotSize);
      labelParts.push(`${wholesaleUnitLabel(product)} ×${lotSize}`);
    } else {
      listPrice = round2(variant && variant.price !== null ? variant.price : product.price);
    }

    const percent = discountFor(product, { wholesale: line.wholesale });
    const unitPrice = round2(itemUnitPrice({ price: listPrice, discountPercent: percent }));
    return {
      productId: product.id,
      variantId: variant ? variant.id : null,
      wholesale: line.wholesale,
      name: product.name,
      sku: product.sku || null,
      label: labelParts.length ? labelParts.join(' · ').slice(0, 255) : null,
      lotSize,
      listPrice,
      unitPrice,
      discountPercent: percent || null,
      quantity: line.quantity,
      lineTotal: round2(unitPrice * line.quantity),
      position,
    };
  });
}

async function findByClientOrderId(vendorId, clientOrderId, options = {}) {
  return db.Order.findOne({ where: { vendorId, clientOrderId }, ...options });
}

// Textos del pedido ya saneados (los mismos al crear y al editar).
function customerFields(body) {
  return {
    customerName: cleanText(body?.customerName, ORDER_MAX_LENGTHS.customerName) || null,
    customerPhone: cleanPhone(body?.customerPhone) || null,
    label: cleanText(body?.label, ORDER_MAX_LENGTHS.label) || null,
    address: cleanText(body?.address, ORDER_MAX_LENGTHS.address) || null,
    addressRef: cleanText(body?.addressRef, ORDER_MAX_LENGTHS.addressRef) || null,
    note: cleanText(body?.note, ORDER_MAX_LENGTHS.note) || null,
  };
}

// Renglón tal como se le devuelve al propio cliente: solo qué es y a cuánto quedó.
const publicLine = (l) => ({
  productId: l.productId,
  variantId: l.variantId,
  wholesale: l.wholesale,
  quantity: l.quantity,
  listPrice: l.listPrice,
  unitPrice: l.unitPrice,
  discountPercent: l.discountPercent,
});

function totalsOf(lines) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.listPrice * l.quantity, 0));
  const total = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  return { subtotal, total, savings: round2(subtotal - total) };
}

// ¿Puede el cliente editar este pedido ahora? { ok, code, message }.
// Reglas: estado nuevo/confirmado, dentro de la ventana de 24 h desde que se creó y con menos de
// ORDER_MAX_EDITS ediciones.
export function clientEditability(order, now = Date.now()) {
  if (!ORDER_CLIENT_EDITABLE_STATUSES.includes(order.status)) {
    return { ok: false, reason: 'status', message: 'La tienda ya está atendiendo este pedido y no se puede editar. Haz un pedido nuevo.' };
  }
  if (now - new Date(order.createdAt).getTime() > ORDER_EDIT_WINDOW_MS) {
    return { ok: false, reason: 'window', message: `Pasaron más de ${ORDER_EDIT_WINDOW_HOURS} horas y este pedido ya no se puede editar. Haz un pedido nuevo.` };
  }
  if (order.editCount >= ORDER_MAX_EDITS) {
    return { ok: false, reason: 'edits', message: 'Este pedido llegó al límite de ediciones. Haz un pedido nuevo.' };
  }
  return { ok: true };
}

const notEditable = (editability) => new ServiceError(409, editability.message, 'not_editable');

// Mismo contenido (líneas ya recalculadas + datos del cliente) → reenvío duplicado: no se registra edición.
const lineKey = (l) => [l.productId, l.label || '', l.lotSize || 0, Number(l.listPrice), Number(l.unitPrice), Number(l.discountPercent) || 0, l.quantity].join('|');
function sameContent(order, items, lines, fields) {
  if (items.length !== lines.length) return false;
  if (!items.every((item, i) => lineKey(item) === lineKey(lines[i]))) return false;
  return Object.keys(fields).every((key) => (order[key] || null) === (fields[key] || null));
}

// Alta o edición de un pedido anónimo. La autorización para editar es conocer el clientOrderId
// (UUID aleatorio) de ESA tienda; no se devuelve ningún dato del pedido salvo lo mínimo.
//   mode 'create' (POST): crea; si ya existe ese clientOrderId se trata como una edición/reenvío.
//   mode 'update' (PUT): solo edita; si no existe para esta tienda → 404.
// Devuelve { id, number, status, created, updated }.
export async function upsertPublicOrder(vendorRef, body, { mode = 'create' } = {}) {
  const clientOrderId = body?.clientOrderId;
  if (!isUuid(clientOrderId)) throw new ServiceError(400, 'Falta el identificador del pedido.');

  const vendor = await findVendorByRef(vendorRef);
  if (!vendor || !vendor.isActive) throw new ServiceError(404, 'Tienda no encontrada.');

  const existing = await findByClientOrderId(vendor.id, clientOrderId);
  if (!existing && mode === 'update') throw new ServiceError(404, 'Pedido no encontrado.', 'not_found');

  // Además del número, devuelve el total y los precios vigentes de cada renglón (los de la BD) para
  // que el carrito del cliente se alinee con lo que la tienda guardó.
  let lines = null;
  const asResult = (order, flags, pricedLines = lines) => ({
    id: order.id,
    number: order.number,
    status: order.status,
    total: num(order.total),
    lines: pricedLines ? pricedLines.map(publicLine) : null,
    created: false,
    updated: false,
    ...flags,
  });
  const lineInput = parseLines(body?.items); // valida forma y límites siempre

  // Cálculo desde la BD. Si el pedido ya no es editable y el cálculo falla (p. ej. un producto
  // desapareció), lo que corresponde decir es que no se puede editar, no que falte el producto.
  let pricingError = null;
  try {
    if (existing && vendor.isOnline === false) throw new ServiceError(409, 'La tienda no está recibiendo pedidos por ahora.');
    lines = await priceLines(vendor, lineInput);
  } catch (error) {
    if (!(error instanceof ServiceError)) throw error;
    pricingError = error;
  }
  if (!existing && pricingError) throw pricingError;
  if (!existing && vendor.isOnline === false) throw new ServiceError(409, 'La tienda no está recibiendo pedidos por ahora.');

  const fields = customerFields(body);

  if (existing) return editExisting(vendor, existing, { lines, pricingError, fields }, asResult);

  const { subtotal, total, savings } = totalsOf(lines);
  try {
    return await db.sequelize.transaction(async (transaction) => {
      // Un solo pedido a la vez por tienda: el consecutivo (max + 1) y la revisión de idempotencia
      // quedan serializados. El lock se libera al terminar la transacción.
      await lockVendorOrders(vendor.id, transaction);

      const again = await findByClientOrderId(vendor.id, clientOrderId, { transaction });
      if (again) return asResult(again, {});

      const last = await db.Order.max('number', { where: { vendorId: vendor.id }, transaction });
      const created = await db.Order.create({
        vendorId: vendor.id,
        number: (last || 0) + 1,
        status: DEFAULT_ORDER_STATUS,
        ...fields,
        subtotal,
        savings,
        total,
        source: 'whatsapp',
        clientOrderId,
      }, { transaction });

      await db.OrderItem.bulkCreate(lines.map((l) => ({ ...l, orderId: created.id })), { transaction });
      await db.OrderStatusEvent.create({
        orderId: created.id, kind: 'status', fromStatus: null, toStatus: DEFAULT_ORDER_STATUS, changedBy: null,
      }, { transaction });

      return asResult(created, { created: true });
    });
  } catch (error) {
    // Carrera improbable (el lock la evita): otro request insertó el mismo clientOrderId.
    if (error instanceof UniqueConstraintError) {
      const dup = await findByClientOrderId(vendor.id, clientOrderId);
      if (dup) return asResult(dup, {});
    }
    throw error;
  }
}

async function lockVendorOrders(vendorId, transaction) {
  await db.sequelize.query('SELECT pg_advisory_xact_lock(:ns, hashtext(:vendorId))', {
    replacements: { ns: 7301, vendorId },
    transaction,
  });
}

// Edición por el cliente de un pedido existente (ver upsertPublicOrder).
async function editExisting(vendor, existing, { lines, pricingError, fields }, asResult) {
  return db.sequelize.transaction(async (transaction) => {
    // Bloquea la fila: una edición y un cambio de estado del vendedor no se pisan.
    const order = await db.Order.findOne({ where: { id: existing.id }, transaction, lock: transaction.LOCK.UPDATE });
    const editability = clientEditability(order);
    if (!editability.ok && pricingError) throw notEditable(editability);
    if (pricingError) throw pricingError;

    // El teléfono que el vendedor completó a mano no se borra si el cliente edita sin escribir uno.
    const applied = { ...fields, customerPhone: fields.customerPhone || order.customerPhone };

    const items = await db.OrderItem.findAll({ where: { orderId: order.id }, order: [['position', 'ASC']], transaction });
    // Reenvío idéntico (doble clic, reintento tras timeout): no es una edición, devuelve el mismo pedido.
    if (sameContent(order, items, lines, applied)) return asResult(order, {});
    if (!editability.ok) throw notEditable(editability);

    const { subtotal, total, savings } = totalsOf(lines);
    const statusBefore = order.status;
    const statusAfter = statusBefore === 'confirmado' ? DEFAULT_ORDER_STATUS : statusBefore; // vuelve a "nuevo"
    const previousTotal = num(order.total);

    await db.OrderItem.destroy({ where: { orderId: order.id }, transaction });
    await db.OrderItem.bulkCreate(lines.map((l) => ({ ...l, orderId: order.id })), { transaction });
    await order.update({
      ...applied,
      subtotal,
      savings,
      total,
      status: statusAfter,
      editCount: order.editCount + 1,
      lastEditedAt: new Date(),
    }, { transaction });
    await db.OrderStatusEvent.create({
      orderId: order.id,
      kind: 'edited',
      fromStatus: statusBefore,
      toStatus: statusAfter,
      note: `Editado por el cliente: ${lines.length} ${lines.length === 1 ? 'producto' : 'productos'}, total ${previousTotal === total ? `$${total.toFixed(2)}` : `$${previousTotal.toFixed(2)} → $${total.toFixed(2)}`}`,
      changedBy: null,
    }, { transaction });

    return asResult(order, { updated: true });
  });
}

// Estado mínimo del pedido para su propio cliente (por clientOrderId): lo que la UI del carrito
// necesita para ofrecer "Editar" o "Hacer un pedido nuevo". No devuelve items ni datos personales.
export async function getPublicOrderStatus(vendorRef, clientOrderId) {
  if (!isUuid(clientOrderId)) throw new ServiceError(400, 'Falta el identificador del pedido.');
  const vendor = await findVendorByRef(vendorRef);
  if (!vendor || !vendor.isActive) throw new ServiceError(404, 'Tienda no encontrada.');
  const order = await findByClientOrderId(vendor.id, clientOrderId, {
    attributes: ['id', 'number', 'status', 'total', 'createdAt', 'editCount', 'lastEditedAt'],
  });
  if (!order) throw new ServiceError(404, 'Pedido no encontrado.', 'not_found');
  const editability = clientEditability(order);
  return {
    number: order.number,
    status: order.status,
    total: num(order.total),
    editable: editability.ok,
    ...(!editability.ok && { reason: editability.reason, message: editability.message }),
  };
}

// ───────────────────────── Lectura y gestión (con sesión) ─────────────────────────

function plainOrder(order) {
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    label: order.label,
    address: order.address,
    addressRef: order.addressRef,
    note: order.note,
    subtotal: num(order.subtotal),
    savings: num(order.savings),
    total: num(order.total),
    source: order.source,
    vendorNote: order.vendorNote,
    editCount: order.editCount,
    lastEditedAt: order.lastEditedAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

// Conteo por estado de la tienda: { nuevo: 2, confirmado: 0, …, all: 2 }.
export async function orderCounts(vendorId, extraWhere = null) {
  const rows = await db.Order.findAll({
    attributes: ['status', [fn('COUNT', col('id')), 'n']],
    where: extraWhere ? { [Op.and]: [{ vendorId }, extraWhere] } : { vendorId },
    group: ['status'],
    raw: true,
  });
  const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  let all = 0;
  for (const row of rows) {
    const n = Number(row.n);
    if (row.status in counts) counts[row.status] = n;
    all += n;
  }
  return { ...counts, all };
}

// ---- Búsqueda ----
// Texto libre saneado: sin caracteres de control, espacios colapsados, máx. ORDER_SEARCH_MAX.
export const ORDER_SEARCH_MAX = 60;
export function cleanSearch(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, ORDER_SEARCH_MAX);
}
// Escapa los comodines de LIKE (% _ \) para que el texto del usuario se busque literal.
const likeEscape = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

// Condición WHERE para `q` (null si no hay búsqueda). Todo va parametrizado (operadores de Sequelize
// y `replacements`), nunca concatenado. Busca por: número (#12 o 12), cliente, nombre del pedido,
// teléfono (literal y solo dígitos) y nombre de producto de los renglones.
async function searchCondition(vendorId, rawQuery) {
  const q = cleanSearch(rawQuery);
  if (!q) return null;
  const pattern = `%${likeEscape(q)}%`;
  const conditions = [
    { customerName: { [Op.iLike]: pattern } },
    { label: { [Op.iLike]: pattern } },
    { customerPhone: { [Op.iLike]: pattern } },
  ];
  const asNumber = q.match(/^#?\s*(\d{1,9})$/);
  if (asNumber) conditions.push({ number: Number(asNumber[1]) });
  const digits = q.replace(/\D/g, '');
  if (digits.length >= 3) {
    conditions.push(sqlWhere(fn('regexp_replace', col('customerPhone'), '\\D', '', 'g'), { [Op.like]: `%${digits}%` }));
  }
  const itemRows = await db.sequelize.query(
    'SELECT DISTINCT oi."orderId" AS id FROM order_items oi JOIN orders o ON o.id = oi."orderId" WHERE o."vendorId" = :vendorId AND oi."name" ILIKE :pattern LIMIT 500',
    { replacements: { vendorId, pattern }, type: QueryTypes.SELECT },
  );
  if (itemRows.length) conditions.push({ id: { [Op.in]: itemRows.map((r) => r.id) } });
  return { [Op.or]: conditions };
}

// Lista paginada (más recientes primero). `status` vacío = todos.
export async function listOrders(vendorId, { status = '', page = 1, pageSize = ORDERS_PAGE_SIZE, q = '', from = null, to = null } = {}) {
  if (status && !isOrderStatus(status)) throw new ServiceError(400, 'Estado inválido.');
  const size = Math.min(Math.max(parseInt(pageSize, 10) || ORDERS_PAGE_SIZE, 1), 500);
  const current = Math.max(parseInt(page, 10) || 1, 1);
  const search = await searchCondition(vendorId, q);
  // from (incluido) y to (excluido) son instantes; filtran por la fecha en que llegó el pedido.
  const created = (from || to) && { ...(from && { [Op.gte]: from }), ...(to && { [Op.lt]: to }) };
  const where = { vendorId, ...(status && { status }), ...(created && { createdAt: created }), ...(search && { [Op.and]: [search] }) };

  const [{ rows, count }, counts, matchCounts] = await Promise.all([
    db.Order.findAndCountAll({
      where,
      attributes: LIST_ATTRIBUTES,
      order: [['createdAt', 'DESC'], ['number', 'DESC']],
      limit: size,
      offset: (current - 1) * size,
    }),
    orderCounts(vendorId),
    search ? orderCounts(vendorId, search) : null,
  ]);

  return {
    orders: rows.map(summarize),
    counts,
    matchCounts,
    page: current,
    pageSize: size,
    total: count,
    hasMore: current * size < count,
  };
}

// Tarjeta de lista/tablero (sin renglones ni historial).
const LIST_ATTRIBUTES = [
  'id', 'number', 'status', 'label', 'customerName', 'customerPhone', 'total', 'createdAt', 'updatedAt', 'editCount', 'lastEditedAt',
  [literal('(SELECT COUNT(*) FROM order_items oi WHERE oi."orderId" = "Order"."id")'), 'itemCount'],
];
const summarize = (o) => ({
  id: o.id,
  number: o.number,
  status: o.status,
  label: o.label,
  customerName: o.customerName,
  customerPhone: o.customerPhone,
  total: num(o.total),
  itemCount: Number(o.get('itemCount')),
  editCount: o.editCount,
  lastEditedAt: o.lastEditedAt,
  createdAt: o.createdAt,
  updatedAt: o.updatedAt,
});

// Tablero: una columna por estado en UNA consulta lógica. Los estados abiertos (nuevo…listo) traen
// todo lo abierto (tope de seguridad BOARD_OPEN_CAP); entregado y cancelado traen solo los más
// recientes por último cambio (`closedLimits`, de BOARD_CLOSED_STEP en BOARD_CLOSED_STEP) y avisan
// si hay más. Los contadores son siempre los reales.
export const BOARD_OPEN_CAP = 300;
export const BOARD_CLOSED_STEP = 20;
export const BOARD_CLOSED_MAX = 200;
const BOARD_OPEN = ['nuevo', 'confirmado', 'preparando', 'listo'];
const BOARD_CLOSED = ['entregado', 'cancelado'];

// Orden de las columnas: Nuevo, Confirmado y Preparando van MÁS ANTIGUO PRIMERO (lo que lleva más
// tiempo esperando, arriba); Listo, Entregado y Cancelado, lo más reciente primero.
export const BOARD_WAITING = ['nuevo', 'confirmado', 'preparando'];

export async function listBoard(vendorId, closedLimits = {}, q = '') {
  const limitFor = (status) => {
    const n = parseInt(closedLimits[status], 10);
    return Math.min(Math.max(Number.isFinite(n) ? n : BOARD_CLOSED_STEP, BOARD_CLOSED_STEP), BOARD_CLOSED_MAX);
  };
  const search = await searchCondition(vendorId, q);
  const scope = (status) => ({ vendorId, status, ...(search && { [Op.and]: [search] }) });
  const [waiting, listo, closed, counts, matchCounts] = await Promise.all([
    db.Order.findAll({
      where: scope(BOARD_WAITING),
      attributes: LIST_ATTRIBUTES,
      order: [['createdAt', 'ASC'], ['number', 'ASC']],
      limit: BOARD_OPEN_CAP,
    }),
    db.Order.findAll({
      where: scope('listo'),
      attributes: LIST_ATTRIBUTES,
      order: [['createdAt', 'DESC'], ['number', 'DESC']],
      limit: BOARD_OPEN_CAP,
    }),
    Promise.all(BOARD_CLOSED.map((status) => db.Order.findAll({
      where: scope(status),
      attributes: LIST_ATTRIBUTES,
      order: [['updatedAt', 'DESC'], ['number', 'DESC']],
      limit: limitFor(status),
    }))),
    orderCounts(vendorId),
    search ? orderCounts(vendorId, search) : null,
  ]);
  const columns = Object.fromEntries(ORDER_STATUSES.map((status) => [status, []]));
  for (const o of waiting) columns[o.status].push(summarize(o));
  columns.listo = listo.map(summarize);
  BOARD_CLOSED.forEach((status, i) => { columns[status] = closed[i].map(summarize); });
  return {
    columns,
    counts,
    matchCounts, // null sin búsqueda; con búsqueda, los contadores de las coincidencias
    limits: Object.fromEntries(BOARD_CLOSED.map((status) => [status, limitFor(status)])),
    openTruncated: waiting.length >= BOARD_OPEN_CAP || listo.length >= BOARD_OPEN_CAP,
  };
}

// Resumen para los avisos de pedido nuevo/editado (se consulta cada ~15 s desde el panel):
// contadores reales + los últimos pedidos en estado "nuevo" con su actividad (creación o última
// edición del cliente). `serverNow` evita depender del reloj del navegador.
export async function ordersActivity(vendorId) {
  const [counts, rows] = await Promise.all([
    orderCounts(vendorId),
    db.Order.findAll({
      where: { vendorId, status: 'nuevo' },
      attributes: ['id', 'number', 'label', 'customerName', 'total', 'createdAt', 'lastEditedAt', 'editCount'],
      order: [[literal('COALESCE("lastEditedAt", "createdAt")'), 'DESC']],
      limit: 10,
    }),
  ]);
  return {
    counts,
    serverNow: new Date().toISOString(),
    recent: rows.map((o) => ({
      id: o.id,
      number: o.number,
      label: o.label,
      customerName: o.customerName,
      total: num(o.total),
      createdAt: o.createdAt,
      lastEditedAt: o.lastEditedAt,
      editCount: o.editCount,
    })),
  };
}

async function loadOrderDetail(vendorId, orderId, options = {}) {
  if (!isUuid(orderId)) return null;
  const order = await db.Order.findOne({
    where: { id: orderId, vendorId }, // el vendorId de la URL/sesión acota la búsqueda (sin IDOR)
    include: [
      { model: db.OrderItem, as: 'items' },
      { model: db.OrderStatusEvent, as: 'events' },
    ],
    order: [
      [{ model: db.OrderItem, as: 'items' }, 'position', 'ASC'],
      [{ model: db.OrderStatusEvent, as: 'events' }, 'createdAt', 'ASC'],
    ],
    ...options,
  });
  if (!order) return null;
  return {
    ...plainOrder(order),
    items: order.items.map((i) => ({
      id: i.id,
      productId: i.productId,
      name: i.name,
      sku: i.sku,
      label: i.label,
      lotSize: i.lotSize,
      listPrice: num(i.listPrice),
      unitPrice: num(i.unitPrice),
      discountPercent: num(i.discountPercent),
      quantity: i.quantity,
      lineTotal: num(i.lineTotal),
    })),
    events: order.events.map((e) => ({
      id: e.id,
      kind: e.kind,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      note: e.note,
      createdAt: e.createdAt,
      byStaff: Boolean(e.changedBy),
      byAgent: Boolean(e.via),
      agentName: e.viaLabel,
    })),
  };
}

export async function getOrder(vendorId, orderId) {
  const order = await loadOrderDetail(vendorId, orderId);
  if (!order) throw new ServiceError(404, 'Pedido no encontrado.');
  return order;
}

// Cambia estado y/o nota interna. Cada cambio de estado deja un evento en el historial.
// `agent` ({ via, label }) marca los cambios hechos por un agente; en ese caso también dejan huella
// en el historial los cambios de nota y teléfono.
export async function updateOrder(vendorId, orderId, body, userId, agent = null) {
  const wantsStatus = body?.status !== undefined;
  const wantsNote = body?.vendorNote !== undefined;
  const wantsPhone = body?.customerPhone !== undefined;
  if (!wantsStatus && !wantsNote && !wantsPhone) throw new ServiceError(400, 'Nada que actualizar.');
  // Teléfono que el vendedor completa a mano al ver el chat del cliente. Misma validación que el
  // del cliente; vacío = borrarlo.
  let phone = null;
  if (wantsPhone) {
    if (body.customerPhone !== null && typeof body.customerPhone !== 'string') throw new ServiceError(400, 'Teléfono inválido.');
    phone = cleanPhone(body.customerPhone || '');
    if ((body.customerPhone || '').trim() && !phone) throw new ServiceError(400, 'Teléfono inválido: escribe al menos 7 dígitos.');
  }
  if (wantsStatus && !isOrderStatus(body.status)) throw new ServiceError(400, 'Estado inválido.');
  if (wantsNote && body.vendorNote !== null && typeof body.vendorNote !== 'string') {
    throw new ServiceError(400, 'Nota inválida.');
  }
  if (!isUuid(orderId)) throw new ServiceError(404, 'Pedido no encontrado.');

  await db.sequelize.transaction(async (transaction) => {
    const order = await db.Order.findOne({
      where: { id: orderId, vendorId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!order) throw new ServiceError(404, 'Pedido no encontrado.');

    const changes = {};
    const origin = agent ? { via: agent.via, viaLabel: cleanText(agent.label, 60) || null } : {};
    if (wantsNote) {
      changes.vendorNote = cleanMultiline(body.vendorNote || '', ORDER_MAX_LENGTHS.vendorNote) || null;
    }
    if (wantsPhone) changes.customerPhone = phone || null;
    if (wantsStatus && body.status !== order.status) {
      changes.status = body.status;
      await db.OrderStatusEvent.create({
        orderId: order.id,
        fromStatus: order.status,
        toStatus: body.status,
        changedBy: userId || null,
        ...origin,
      }, { transaction });
    }
    if (agent) {
      const touched = [
        'vendorNote' in changes && changes.vendorNote !== order.vendorNote && 'nota interna',
        'customerPhone' in changes && changes.customerPhone !== order.customerPhone && 'teléfono del cliente',
      ].filter(Boolean);
      if (touched.length) {
        const status = changes.status || order.status;
        await db.OrderStatusEvent.create({
          orderId: order.id, kind: 'details', fromStatus: status, toStatus: status,
          note: `Cambió: ${touched.join(' y ')}`, changedBy: userId || null, ...origin,
        }, { transaction });
      }
    }
    if (Object.keys(changes).length) await order.update(changes, { transaction });
  });

  return getOrder(vendorId, orderId);
}
