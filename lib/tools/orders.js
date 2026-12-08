import { QueryTypes } from 'sequelize';
import { z } from 'zod';
import db from '@/db/index.js';
import { listOrders, getOrder, updateOrder, orderCounts } from '@/lib/services/orderService';
import { ORDER_STATUSES, ORDER_WAIT_THRESHOLDS_MIN, orderStatusLabel } from '@/app/lib/order-status';
import { ORDER_MAX_LENGTHS, whatsappLink } from '@/app/lib/orders';
import { getCountry } from '@/app/lib/countries';
import { ToolError } from './errors';
import { money, localTime, localDate, startOfDay, addDays, TIME_ZONE } from './format';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Fecha inexistente.');
const status = z.enum(ORDER_STATUSES);
const orderRef = {
  orderId: z.uuid().optional().describe('Id del pedido (usa este o number).'),
  number: z.number().int().min(1).max(2147483647).optional().describe('Número visible del pedido, p. ej. 12.'),
};

const listItem = (o) => ({
  orderId: o.id,
  number: o.number,
  status: o.status,
  customerName: o.customerName,
  customerPhone: o.customerPhone,
  label: o.label,
  products: o.itemCount,
  total: money(o.total),
  createdAt: localTime(o.createdAt),
  editedByCustomerAt: localTime(o.lastEditedAt),
});

function detail(order, store) {
  return {
    orderId: order.id,
    number: order.number,
    status: order.status,
    statusLabel: orderStatusLabel(order.status),
    createdAt: localTime(order.createdAt),
    customer: {
      name: order.customerName,
      phone: order.customerPhone,
      whatsappLink: whatsappLink(order.customerPhone, getCountry(store.country).dial),
      address: order.address,
      addressReference: order.addressRef,
    },
    label: order.label,
    customerNote: order.note,
    internalNote: order.vendorNote,
    items: order.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      option: i.label,
      sku: i.sku,
      quantity: i.quantity,
      listPrice: money(i.listPrice),
      unitPrice: money(i.unitPrice),
      discountPercent: i.discountPercent,
      lineTotal: money(i.lineTotal),
    })),
    subtotal: money(order.subtotal),
    savings: money(order.savings),
    total: money(order.total),
    history: order.events.map((e) => ({
      at: localTime(e.createdAt),
      kind: e.kind,
      from: e.fromStatus,
      to: e.toStatus,
      note: e.note,
      by: e.byAgent ? `agente${e.agentName ? ` (${e.agentName})` : ''}` : e.byStaff ? 'tienda' : e.kind === 'edited' ? 'cliente' : 'sistema',
    })),
  };
}

// Id del pedido a partir de { orderId } o { number }, siempre dentro de la tienda.
async function resolveOrderId(store, { orderId, number }) {
  if (Boolean(orderId) === (number !== undefined)) throw new ToolError('invalid_arguments', 'Indica orderId o number (solo uno).');
  const found = await db.Order.findOne({ where: { vendorId: store.id, ...(orderId ? { id: orderId } : { number }) }, attributes: ['id'] });
  if (!found) throw new ToolError('not_found', 'Pedido no encontrado.');
  return found.id;
}

// Periodo en hora de México. Devuelve { from, to } como fechas AAAA-MM-DD incluidas (null = sin límite).
function resolvePeriod({ period, from, to }) {
  if (from || to) {
    if (period) throw new ToolError('invalid_arguments', 'Usa period o from/to, no ambos.');
    if (from && to && from > to) throw new ToolError('invalid_arguments', 'from no puede ser posterior a to.');
    return { from: from || null, to: to || null };
  }
  const today = localDate();
  const monthStart = `${today.slice(0, 7)}-01`;
  switch (period || 'last_30_days') {
    case 'today': return { from: today, to: today };
    case 'yesterday': return { from: addDays(today, -1), to: addDays(today, -1) };
    case 'last_7_days': return { from: addDays(today, -6), to: today };
    case 'this_month': return { from: monthStart, to: today };
    case 'last_month': {
      const end = addDays(monthStart, -1);
      return { from: `${end.slice(0, 7)}-01`, to: end };
    }
    case 'all': return { from: null, to: null };
    default: return { from: addDays(today, -29), to: today };
  }
}

const instants = ({ from, to }) => ({
  from: from ? startOfDay(from) : null,
  to: to ? startOfDay(addDays(to, 1)) : null,
});

async function summary(store, args) {
  const period = resolvePeriod(args);
  const { from, to } = instants(period);
  const range = `o."vendorId" = :vendorId${from ? ' AND o."createdAt" >= :from' : ''}${to ? ' AND o."createdAt" < :to' : ''}`;
  const run = (sql) => db.sequelize.query(sql, { replacements: { vendorId: store.id, from, to }, type: QueryTypes.SELECT });

  // Esperando de más: pasaron el primer umbral del tablero para su estado.
  const waitingSql = Object.entries(ORDER_WAIT_THRESHOLDS_MIN)
    .map(([s, [warn]]) => `(o."status" = '${s}' AND o."createdAt" <= NOW() - INTERVAL '${Number(warn)} minutes')`)
    .join(' OR ');

  const [byStatus, sales, top, waiting, current] = await Promise.all([
    run(`SELECT o."status", COUNT(*)::int AS orders, COALESCE(SUM(o."total"), 0) AS amount FROM orders o WHERE ${range} GROUP BY o."status"`),
    run(`SELECT COUNT(*)::int AS orders, COALESCE(SUM(o."total"), 0) AS amount FROM orders o WHERE ${range} AND o."status" <> 'cancelado'`),
    run(`SELECT oi."name", oi."label", SUM(oi."quantity")::int AS quantity, SUM(oi."lineTotal") AS amount
         FROM order_items oi JOIN orders o ON o."id" = oi."orderId"
         WHERE ${range} AND o."status" <> 'cancelado'
         GROUP BY oi."name", oi."label" ORDER BY quantity DESC, amount DESC LIMIT 10`),
    run(`SELECT o."id", o."number", o."status", o."customerName", o."total", o."createdAt", COUNT(*) OVER()::int AS "all"
         FROM orders o WHERE o."vendorId" = :vendorId AND (${waitingSql}) ORDER BY o."createdAt" ASC LIMIT 20`),
    orderCounts(store.id),
  ]);

  const inPeriod = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const row of byStatus) inPeriod[row.status] = row.orders;
  const { orders, amount } = sales[0];

  return {
    period: { from: period.from, to: period.to, timeZone: TIME_ZONE },
    sales: { orders, total: money(amount), averageTicket: orders ? money(amount / orders) : money(0), note: 'Excluye pedidos cancelados.' },
    ordersByStatusInPeriod: inPeriod,
    ordersByStatusNow: current,
    topProducts: top.map((t) => ({ name: t.name, option: t.label, quantity: t.quantity, total: money(t.amount) })),
    waitingTooLong: {
      count: waiting[0]?.all || 0,
      oldest: waiting.map((o) => ({
        orderId: o.id,
        number: o.number,
        status: o.status,
        customerName: o.customerName,
        total: money(o.total),
        createdAt: localTime(o.createdAt),
        waitingMinutes: Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000),
      })),
    },
  };
}

export const orderTools = [
  {
    name: 'list_orders',
    title: 'Lista de pedidos',
    description: 'Pedidos de la tienda, del más reciente al más antiguo. Filtra por estado, fechas (hora de México) y búsqueda (número, cliente, teléfono, nombre del pedido o producto).',
    input: {
      status: status.optional(),
      from: date.optional().describe('Desde este día, incluido (AAAA-MM-DD).'),
      to: date.optional().describe('Hasta este día, incluido (AAAA-MM-DD).'),
      search: z.string().max(60).optional(),
      page: z.number().int().min(1).max(10000).optional(),
      pageSize: z.number().int().min(1).max(50).optional(),
    },
    async run({ store }, args) {
      const range = instants({ from: args.from, to: args.to });
      const result = await listOrders(store.id, { status: args.status, page: args.page, pageSize: args.pageSize, q: args.search, ...range });
      return {
        orders: result.orders.map(listItem),
        matching: result.total,
        page: result.page,
        hasMore: result.hasMore,
        ordersByStatusNow: result.counts,
      };
    },
  },
  {
    name: 'get_order',
    title: 'Detalle de un pedido',
    description: 'Productos, totales, cliente, dirección, notas e historial de un pedido.',
    input: orderRef,
    async run({ store }, args) {
      return detail(await getOrder(store.id, await resolveOrderId(store, args)), store);
    },
  },
  {
    name: 'orders_summary',
    title: 'Resumen de pedidos y ventas',
    description: 'Conteo por estado, ventas del periodo (hora de México, sin cancelados), más vendidos y pedidos que llevan mucho esperando.',
    input: {
      period: z.enum(['today', 'yesterday', 'last_7_days', 'last_30_days', 'this_month', 'last_month', 'all']).optional().describe('Por defecto last_30_days.'),
      from: date.optional(),
      to: date.optional(),
    },
    run: ({ store }, args) => summary(store, args),
  },
  {
    name: 'update_order',
    title: 'Actualizar un pedido',
    description: `Cambia el estado (${ORDER_STATUSES.join(', ')}), la nota interna o el teléfono del cliente. Queda en el historial. Los productos y totales no se pueden cambiar. Confirma con el usuario antes de cancelar.`,
    write: true,
    input: {
      ...orderRef,
      status: status.optional(),
      internalNote: z.string().max(ORDER_MAX_LENGTHS.vendorNote).nullable().optional().describe('Reemplaza la nota interna; null o "" la vacía.'),
      customerPhone: z.string().max(ORDER_MAX_LENGTHS.customerPhone).nullable().optional(),
    },
    async run({ store, ctx }, args) {
      const orderId = await resolveOrderId(store, args);
      const body = {
        ...(args.status !== undefined && { status: args.status }),
        ...(args.internalNote !== undefined && { vendorNote: args.internalNote }),
        ...(args.customerPhone !== undefined && { customerPhone: args.customerPhone }),
      };
      const order = await updateOrder(store.id, orderId, body, ctx.actor.userId, { via: ctx.actor.type, label: ctx.actor.label });
      return detail(order, store);
    },
  },
];
