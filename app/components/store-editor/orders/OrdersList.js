'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, ChevronRight, Pencil } from 'lucide-react';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { ORDER_STATUSES, ORDER_STATUS_META } from '@/app/lib/order-status';
import { ORDERS_PAGE_SIZE } from '@/app/lib/orders';
import { apiBaseFor } from '../roles';
import { emitOrderCounts, ORDERS_POLL_MS } from '../orderEvents';
import OrderStatusBadge from './OrderStatusBadge';
import OrdersToolbar from './OrdersToolbar';
import OrdersSearch from './OrdersSearch';
import OrderDetailSheet from './OrderDetailSheet';
import { Badge } from '@/app/components/ui/badge';
import { money, relativeTime } from './format';

// Pestañas de texto (mismo lenguaje que VendorTabs / CategoryFilterBar): la activa va en naranja.
const FILTER =
  'inline-flex h-11 items-center gap-1.5 border-b-2 bg-transparent px-2 text-sm whitespace-nowrap transition-colors duration-100 ease-out hover:text-[var(--accent-text)] active:text-[var(--accent-text)] focus-visible:outline-none focus-visible:text-[var(--accent-text)] focus-visible:ring-2 focus-visible:ring-ring';
const FILTER_ON = 'border-[var(--accent)] font-extrabold text-[var(--accent-text)]';
const FILTER_OFF = 'border-transparent font-bold text-[var(--muted)]';

const FILTERS = [{ key: '', label: 'Todos' }, ...ORDER_STATUSES.map((s) => ({ key: s, label: ORDER_STATUS_META[s].label.replace(' / en camino', '') }))];

// Vista Lista (con filtro por estado) + detalle en hoja lateral. Un solo código para admin y vendedor.
export default function OrdersList({ vendorId, role, defaultDial, view, onViewChange, query, onQueryChange, search, highlights = {}, onSeen, alertTick }) {
  const apiBase = `${apiBaseFor(role)}/${vendorId}/orders`;
  const [status, setStatus] = useState('');
  const [pageCount, setPageCount] = useState(1); // cuántas "páginas" de 20 se muestran
  const [data, setData] = useState(null); // { orders, counts, total, hasMore }
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const requestRef = useRef(0);

  const load = useCallback(async ({ quiet = false } = {}) => {
    const request = ++requestRef.current;
    if (!quiet) setLoading(true);
    try {
      const params = new URLSearchParams({ page: '1', pageSize: String(pageCount * ORDERS_PAGE_SIZE) });
      if (status) params.set('status', status);
      if (search) params.set('q', search);
      const res = await fetch(`${apiBase}?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const next = await res.json();
      if (request !== requestRef.current) return; // llegó una respuesta más nueva
      setData(next);
      setError('');
      setNow(Date.now());
      emitOrderCounts(next.counts);
    } catch {
      if (request === requestRef.current && !quiet) setError('No pudimos cargar los pedidos. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [apiBase, status, pageCount, search]);

  // Carga inicial y al cambiar filtro / "cargar más".
  useEffect(() => { load(); }, [load]);

  // Cambió la búsqueda: vuelve a la primera página.
  useEffect(() => { setPageCount(1); }, [search]);

  // Llegó un pedido nuevo/editado (aviso): refresca ya.
  useEffect(() => { if (alertTick) load({ quiet: true }); }, [alertTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refresco ligero cada ~30 s mientras la pestaña del navegador esté visible.
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') load({ quiet: true }); };
    const timer = setInterval(tick, ORDERS_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  const changeFilter = (key) => {
    if (key === status) return;
    setStatus(key);
    setPageCount(1);
    setData(null);
  };

  // Tras cambiar un pedido en el detalle: refleja el estado en la lista y los contadores al instante.
  const handleUpdated = useCallback((order, counts) => {
    setData((prev) => prev && {
      ...prev,
      counts,
      orders: prev.orders
        .map((o) => (o.id === order.id ? { ...o, status: order.status } : o))
        .filter((o) => !status || o.status === status),
    });
    emitOrderCounts(counts);
  }, [status]);

  const counts = data?.matchCounts || data?.counts; // con búsqueda, los filtros cuentan coincidencias
  const orders = data?.orders || [];

  return (
    // min-w-0: la tarjeta es ítem de un grid (.page-shell); sin esto las pestañas con scroll la ensanchan.
    <Card className="min-w-0 border-[var(--border)] bg-[var(--surface)]">
      <CardContent className="space-y-4 pt-6">
        <OrdersToolbar view={view} onViewChange={onViewChange} count={data?.counts?.all} loading={loading} onRefresh={() => load()} />
        <OrdersSearch value={query} onChange={onQueryChange} active={Boolean(search)} resultCount={data && !loading ? data.matchCounts?.all ?? data.total : undefined} />

        <div role="group" aria-label="Filtrar por estado" className="flex gap-3 overflow-x-auto -mx-1 px-1">
          {FILTERS.map(({ key, label }) => {
            const on = key === status;
            const n = counts ? (key ? counts[key] : counts.all) : null;
            return (
              <button
                key={key || 'all'}
                type="button"
                onClick={() => changeFilter(key)}
                aria-pressed={on}
                className={`${FILTER} flex-shrink-0 ${on ? FILTER_ON : FILTER_OFF}`}
              >
                {label}
                {n > 0 && <span className="text-xs font-bold tabular-nums opacity-80">{n}</span>}
              </button>
            );
          })}
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-sm font-bold text-[var(--danger)]">
            <span className="flex-1 min-w-[12rem]">{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => load()}>Reintentar</Button>
          </div>
        )}

        {!data && !error && <p className="m-0 py-8 text-center text-sm text-[var(--muted)]" role="status">Cargando pedidos…</p>}

        {data && orders.length === 0 && <EmptyState filtered={Boolean(status)} searching={Boolean(search)} />}

        {orders.length > 0 && (
          <ul className="m-0 grid list-none gap-2 p-0" aria-label="Pedidos">
            {orders.map((order) => (
              <li key={order.id}>
                <OrderRow order={order} now={now} highlight={highlights[order.id]} onOpen={() => { onSeen?.(order.id); setSelectedId(order.id); }} />
              </li>
            ))}
          </ul>
        )}

        {data?.hasMore && (
          <div className="flex justify-center">
            <Button type="button" variant="outline" onClick={() => setPageCount((n) => n + 1)} disabled={loading}>
              Cargar más
            </Button>
          </div>
        )}
        {data && !data.hasMore && data.total > ORDERS_PAGE_SIZE && (
          <p className="m-0 text-center text-xs text-[var(--muted)]">Esos son todos los pedidos.</p>
        )}
      </CardContent>

      <OrderDetailSheet
        apiBase={apiBase}
        orderId={selectedId}
        defaultDial={defaultDial}
        onClose={() => setSelectedId(null)}
        onUpdated={handleUpdated}
      />
    </Card>
  );
}

function OrderRow({ order, now, onOpen, highlight }) {
  const isNew = order.status === 'nuevo';
  const who = order.customerName || 'Cliente sin nombre';
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group flex w-full items-center gap-3 rounded-2xl border-2 bg-[var(--card)] p-3 text-left transition-[border-color,background-color] duration-150 hover:bg-[var(--accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        isNew ? 'border-[var(--accent)]' : 'border-[var(--border)]'
      } ${highlight ? 'order-flash' : ''}`}
      aria-label={`Pedido ${order.number}${order.label ? `, ${order.label}` : ''}, ${who}, ${money(order.total)}. Ver detalle`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-base font-extrabold tabular-nums">#{order.number}</span>
          {order.label && <span className="min-w-0 max-w-full truncate text-sm font-bold text-[var(--muted)]">· {order.label}</span>}
          <OrderStatusBadge status={order.status} />
          {highlight && (
            <Badge variant="outline" className="whitespace-nowrap border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]">
              {highlight === 'edited' ? 'Recién actualizado' : 'Recién llegado'}
            </Badge>
          )}
          {order.editCount > 0 && (
            <Badge variant="outline" className="gap-1 whitespace-nowrap border-transparent bg-[var(--info-soft)] text-[var(--info)]">
              <Pencil className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
              Editado
            </Badge>
          )}
        </div>
        <p className="m-0 truncate text-sm font-bold">{who}</p>
        <p className="m-0 text-xs text-[var(--muted)]">
          <time dateTime={new Date(order.createdAt).toISOString()}>{relativeTime(order.createdAt, now)}</time>
          {' · '}
          {order.itemCount} {order.itemCount === 1 ? 'producto' : 'productos'}
          {order.editCount > 0 && order.lastEditedAt && (
            <> · editado <time dateTime={new Date(order.lastEditedAt).toISOString()}>{relativeTime(order.lastEditedAt, now)}</time></>
          )}
        </p>
      </div>
      <span className="flex-shrink-0 text-base font-extrabold tabular-nums">{money(order.total)}</span>
      <ChevronRight className="h-5 w-5 flex-shrink-0 text-[var(--muted)]" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

export function EmptyState({ filtered, searching = false }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
        <ClipboardList className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="m-0 font-extrabold">{searching ? 'Sin resultados' : filtered ? 'No hay pedidos con este estado' : 'Aún no hay pedidos'}</p>
      <p className="m-0 max-w-[20rem] text-sm text-[var(--muted)]">
        {searching
          ? 'Ningún pedido coincide con tu búsqueda. Prueba con el número, el nombre del cliente, el teléfono o un producto.'
          : filtered
          ? 'Prueba con otro estado o revisa “Todos”.'
          : 'Cuando un cliente termine su pedido por WhatsApp desde la tienda, aparecerá aquí.'}
      </p>
    </div>
  );
}
