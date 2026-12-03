// La vista de pedidos y la pestaña "Pedidos" comparten los contadores sin duplicar peticiones:
// la vista emite este evento cada vez que recibe datos y la pestaña lo escucha.
export const ORDER_COUNTS_EVENT = 'tiendatap:order-counts';
// Refresco de la vista (tablero/lista) mientras está abierta y visible.
export const ORDERS_POLL_MS = 30_000;
// Detección de pedidos nuevos/editados para los avisos (activa en TODAS las pestañas de "Editar tienda").
export const ALERTS_POLL_VISIBLE_MS = 15_000;
export const ALERTS_POLL_HIDDEN_MS = 60_000;
// Se emite cuando llegan pedidos nuevos o editados por el cliente: { orders: [{ id, number, kind }] }.
export const ORDER_ALERT_EVENT = 'tiendatap:order-alert';

export function emitOrderCounts(counts) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ORDER_COUNTS_EVENT, { detail: counts }));
  }
}
