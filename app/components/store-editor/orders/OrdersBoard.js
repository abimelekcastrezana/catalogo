'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor,
  pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { ChevronDown, Clock, GripVertical, MoreHorizontal, Pencil, Phone } from 'lucide-react';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import { Badge } from '@/app/components/ui/badge';
import { ORDER_STATUSES, ORDER_STATUS_META, ORDER_NEXT_STATUS, ORDER_WAIT_THRESHOLDS_MIN, orderStatusLabel, orderWaitLevel } from '@/app/lib/order-status';
import { apiBaseFor } from '../roles';
import { emitOrderCounts, ORDERS_POLL_MS } from '../orderEvents';
import OrderStatusBadge from './OrderStatusBadge';
import OrderDetailSheet from './OrderDetailSheet';
import OrdersToolbar from './OrdersToolbar';
import OrdersSearch from './OrdersSearch';
import { EmptyState } from './OrdersList';
import { money, relativeTime, shortAgo } from './format';

const CLOSED = ['entregado', 'cancelado'];
const CLOSED_STEP = 20; // "Ver más" en Entregado/Cancelado trae de 20 en 20
const DRAG_GUARD_MS = 60_000; // si un arrastre se "pierde", el refresco se reanuda pasado este tiempo
const SECTIONS_KEY = 'tiendatap_orders_sections'; // móvil: secciones abiertas
const DEFAULT_OPEN = ['nuevo', 'confirmado'];
const TOUCH_DELAY_MS = 220; // pulsación larga para arrastrar con el dedo
const TOUCH_TOLERANCE_PX = 8;

const EMPTY_TEXT = {
  nuevo: 'Sin pedidos nuevos. Cuando llegue uno aparece aquí.',
  confirmado: 'Aquí van los que ya confirmaste con el cliente.',
  preparando: 'Aquí van los que estás armando.',
  listo: 'Aquí van los listos para recoger o en camino.',
  entregado: 'Aún no hay pedidos entregados.',
  cancelado: 'Sin pedidos cancelados.',
};

const time = (v) => new Date(v).getTime();
// Nuevo, Confirmado y Preparando: MÁS ANTIGUO primero (el que más lleva esperando, arriba).
// Listo: más reciente primero. Entregado/Cancelado: por último cambio (lo recién movido arriba).
const byOldest = (a, b) => time(a.createdAt) - time(b.createdAt) || a.number - b.number;
const byCreated = (a, b) => time(b.createdAt) - time(a.createdAt) || b.number - a.number;
const byUpdated = (a, b) => time(b.updatedAt) - time(a.updatedAt) || b.number - a.number;
const sorterFor = (status) => (CLOSED.includes(status) ? byUpdated : ORDER_WAIT_THRESHOLDS_MIN[status] ? byOldest : byCreated);

// Mueve un pedido de columna en el estado local (actualización optimista / rollback) y ajusta contadores.
function applyMove(data, orderId, to) {
  if (!data) return data;
  const from = ORDER_STATUSES.find((s) => data.columns[s].some((o) => o.id === orderId));
  if (!from || from === to) return data;
  const order = data.columns[from].find((o) => o.id === orderId);
  const moved = { ...order, status: to, updatedAt: new Date().toISOString() };
  const target = [moved, ...data.columns[to]].sort(sorterFor(to));
  const shift = (c) => (c && { ...c, [from]: Math.max(0, c[from] - 1), [to]: c[to] + 1 });
  return {
    ...data,
    columns: { ...data.columns, [from]: data.columns[from].filter((o) => o.id !== orderId), [to]: target },
    counts: shift(data.counts),
    matchCounts: shift(data.matchCounts),
  };
}

// Con el puntero: solo cuenta la columna que está bajo el puntero (soltar fuera = cancelar).
// Con el teclado (sin puntero): la columna que más se solapa con la tarjeta flotante.
const collisionDetection = (args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args));

// Teclado: las flechas saltan a la columna/sección más cercana en esa dirección.
const ARROWS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
function coordinateGetter(event, { context: { droppableRects, droppableContainers, collisionRect } }) {
  const dir = ARROWS[event.code];
  if (!dir || !collisionRect) return undefined;
  event.preventDefault();
  const cx = collisionRect.left + collisionRect.width / 2;
  const cy = collisionRect.top + collisionRect.height / 2;
  let best = null;
  let bestScore = Infinity;
  for (const container of droppableContainers.getEnabled()) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const dx = rect.left + rect.width / 2 - cx;
    const dy = rect.top + rect.height / 2 - cy;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 8) continue;
    const score = along + (Math.abs(dx * dir[1]) + Math.abs(dy * dir[0])) * 2;
    if (score < bestScore) { best = rect; bestScore = score; }
  }
  return best ? { x: best.left + 12, y: best.top + 12 } : undefined;
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [query]);
  return matches;
}

// Tablero Kanban: una columna por estado. Mover de columna = cambiar de estado. Método principal:
// arrastrar (mouse, dedo con pulsación larga o teclado, con @dnd-kit/core); respaldo: menú "⋯" de la tarjeta.
// Escritorio: cuadrícula 3 x 2. Móvil: secciones apiladas y plegables. Un solo código para admin y vendedor.
export default function OrdersBoard({ vendorId, role, defaultDial, view, onViewChange, query, onQueryChange, search, highlights = {}, onSeen, alertTick }) {
  const apiBase = `${apiBaseFor(role)}/${vendorId}/orders`;
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const [data, setData] = useState(null); // { columns, counts, limits, openTruncated }
  const [closedLimits, setClosedLimits] = useState({ entregado: CLOSED_STEP, cancelado: CLOSED_STEP });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');
  const [problem, setProblem] = useState('');
  const [draggingId, setDraggingId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [dragWidth, setDragWidth] = useState(null);
  const [openSections, setOpenSections] = useState(DEFAULT_OPEN);

  const dataRef = useRef(null);
  const requestRef = useRef(0);
  const dragRef = useRef({ id: null, since: 0, keyboard: false });
  const inflightRef = useRef(0); // PATCH de movimiento en curso
  const pendingRef = useRef(false); // llegó un refresco mientras se arrastraba/guardaba
  const focusRef = useRef(null); // { id, kind: 'open' | 'grip' }
  const announceTimer = useRef(null);
  const problemTimer = useRef(null);

  const commit = useCallback((updater) => {
    const next = updater(dataRef.current);
    dataRef.current = next;
    setData(next);
    return next;
  }, []);

  const busy = () => (dragRef.current.id && Date.now() - dragRef.current.since < DRAG_GUARD_MS) || inflightRef.current > 0;

  const load = useCallback(async ({ quiet = false } = {}) => {
    // El refresco automático no toca el tablero mientras el usuario arrastra o se guarda un movimiento.
    if (quiet && busy()) { pendingRef.current = true; return; }
    const request = ++requestRef.current;
    if (!quiet) setLoading(true);
    try {
      const params = new URLSearchParams({
        board: '1',
        entregadoLimit: String(closedLimits.entregado),
        canceladoLimit: String(closedLimits.cancelado),
      });
      if (search) params.set('q', search);
      const res = await fetch(`${apiBase}?${params}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const next = await res.json();
      if (request !== requestRef.current) return;
      if (busy()) { pendingRef.current = true; return; } // se empezó a arrastrar mientras llegaba
      dataRef.current = next;
      setData(next);
      setError('');
      setNow(Date.now());
      emitOrderCounts(next.counts);
    } catch {
      if (request === requestRef.current && !quiet) setError('No pudimos cargar los pedidos. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [apiBase, closedLimits, search]);

  useEffect(() => { load(); }, [load]);

  // Llegó un pedido nuevo/editado (aviso): refresca ya.
  useEffect(() => { if (alertTick) load({ quiet: true }); }, [alertTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Los tiempos de espera ("hace 25 min") y sus colores se actualizan solos.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') load({ quiet: true }); };
    const timer = setInterval(tick, ORDERS_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  // Secciones abiertas en móvil (recordadas por navegador).
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SECTIONS_KEY) || 'null');
      if (Array.isArray(saved)) setOpenSections(saved.filter((s) => ORDER_STATUSES.includes(s)));
    } catch {
      // sin localStorage o dato ilegible: valores por defecto
    }
  }, []);
  const toggleSection = (status) => {
    setOpenSections((prev) => {
      const next = prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status];
      try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(next)); } catch { /* solo esta visita */ }
      return next;
    });
  };

  useEffect(() => () => { clearTimeout(announceTimer.current); clearTimeout(problemTimer.current); }, []);

  // Tras mover con el menú o el teclado la tarjeta cambia de columna: el foco la sigue.
  useEffect(() => {
    if (!focusRef.current) return;
    const { id, kind } = focusRef.current;
    const el = document.querySelector(`[data-${kind}-order="${id}"]`);
    focusRef.current = null;
    if (el) el.focus({ preventScroll: true });
  }, [data]);

  const say = (text) => {
    setAnnounce(text);
    clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(() => setAnnounce(''), 5000);
  };
  const warn = (text) => {
    setProblem(text);
    clearTimeout(problemTimer.current);
    problemTimer.current = setTimeout(() => setProblem(''), 7000);
  };

  // Cambia el estado: optimista; si el PATCH falla se deshace y se avisa.
  const move = async (order, to, { focus = null } = {}) => {
    if (!order || order.status === to || !ORDER_STATUSES.includes(to)) return;
    const from = order.status;
    if (focus) focusRef.current = { id: order.id, kind: focus };
    inflightRef.current += 1;
    const optimistic = commit((prev) => applyMove(prev, order.id, to));
    if (optimistic) emitOrderCounts(optimistic.counts);
    say(`Pedido ${order.number} movido a ${orderStatusLabel(to)}.`);
    try {
      const res = await fetch(`${apiBase}/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: to }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'No se pudo guardar');
      if (body.counts) { commit((prev) => prev && { ...prev, counts: body.counts }); emitOrderCounts(body.counts); }
    } catch (e) {
      const back = commit((prev) => applyMove(prev, order.id, from));
      if (back) emitOrderCounts(back.counts);
      say('');
      warn(`No se pudo mover el pedido #${order.number} a ${orderStatusLabel(to)}; volvió a ${orderStatusLabel(from)}. ${e.message === 'Failed to fetch' ? 'Sin conexión.' : e.message}`);
    } finally {
      inflightRef.current -= 1;
      if (inflightRef.current === 0 && !dragRef.current.id) { pendingRef.current = false; load({ quiet: true }); }
    }
  };

  // El detalle cambió estado/nota/teléfono: se refleja en el tablero al instante.
  const handleUpdated = useCallback((order, counts) => {
    commit((prev) => prev && { ...applyMove(prev, order.id, order.status), counts });
    emitOrderCounts(counts);
    load({ quiet: true });
  }, [commit, load]);

  const showMore = (status) => setClosedLimits((l) => ({ ...l, [status]: l[status] + CLOSED_STEP }));

  const globalCounts = data?.counts;
  const counts = data?.matchCounts || data?.counts; // con búsqueda, los contadores muestran coincidencias
  const columns = data?.columns;
  const find = (id) => (dataRef.current ? ORDER_STATUSES.flatMap((s) => dataRef.current.columns[s]).find((o) => o.id === id) : null);
  const activeOrder = draggingId ? find(draggingId) : null;

  // ---- Arrastre (@dnd-kit/core) ----
  // Mouse: 6 px de movimiento. Dedo: pulsación larga (el scroll normal de la página no se bloquea:
  // si el dedo se mueve antes, es scroll). Teclado: Espacio/Enter en el asa, flechas, Espacio suelta, Esc cancela.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: TOUCH_DELAY_MS, tolerance: TOUCH_TOLERANCE_PX } }),
    useSensor(KeyboardSensor, { coordinateGetter }),
  );

  const endDrag = () => {
    document.documentElement.style.scrollBehavior = ''; // vuelve el scroll suave global
    dragRef.current = { id: null, since: 0, keyboard: false };
    setDraggingId(null);
    setOverId(null);
    if (pendingRef.current && inflightRef.current === 0) { pendingRef.current = false; load({ quiet: true }); }
  };

  const labelOf = (id) => (ORDER_STATUS_META[id] ? ORDER_STATUS_META[id].label : '');
  const numberOf = (id) => find(id)?.number ?? '';
  const announcements = {
    onDragStart: ({ active }) => `Pedido ${numberOf(active.id)} levantado. Flechas para elegir una columna, Espacio para soltar, Escape para cancelar.`,
    onDragOver: ({ over }) => (over ? `Sobre ${labelOf(over.id)}.` : 'Fuera de las columnas.'),
    onDragEnd: ({ active, over }) => {
      const order = find(active.id);
      if (!over) return `Pedido ${order?.number ?? ''} soltado fuera: sin cambios.`;
      return order?.status === over.id ? `Pedido ${order.number} soltado en la misma columna.` : `Pedido ${order?.number ?? ''} soltado en ${labelOf(over.id)}.`;
    },
    onDragCancel: ({ active }) => `Arrastre cancelado. El pedido ${numberOf(active.id)} no cambió.`,
  };
  const screenReaderInstructions = {
    draggable: 'Para mover este pedido: Espacio o Enter para levantarlo, flechas para elegir otra columna, Espacio para soltarlo y Escape para cancelar.',
  };

  const onDragStart = ({ active, activatorEvent }) => {
    document.documentElement.style.scrollBehavior = 'auto'; // el scroll suave global frena el auto-scroll del arrastre
    dragRef.current = { id: active.id, since: Date.now(), keyboard: activatorEvent?.type === 'keydown' };
    setDraggingId(active.id);
    setDragWidth(active.rect.current.initial?.width ?? null);
  };
  const onDragEnd = ({ active, over }) => {
    const keyboard = dragRef.current.keyboard;
    const order = find(active.id);
    endDrag();
    if (order && over && order.status !== over.id) move(order, over.id, { focus: keyboard ? 'grip' : null });
  };
  const onDragCancel = () => endDrag();

  return (
    <Card className="min-w-0 border-[var(--border)] bg-[var(--surface)]">
      <CardContent className="space-y-4 px-3 pt-6 sm:px-6">
        <OrdersToolbar view={view} onViewChange={onViewChange} count={globalCounts?.all} loading={loading} onRefresh={() => load()} />
        <OrdersSearch value={query} onChange={onQueryChange} active={Boolean(search)} resultCount={data && !loading ? counts.all : undefined} />

        <p className="sr-only" role="status" aria-live="polite">{announce}</p>
        {/* Avisos flotantes (no empujan el tablero: nada se mueve de lugar justo al soltar) */}
        {(announce || problem) && (
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex flex-col items-center gap-2 px-4">
            {announce && <p aria-hidden="true" className="anim-pop-in m-0 max-w-[28rem] rounded-xl border-2 border-[var(--accent)] bg-[var(--card)] px-3 py-2 text-sm font-bold text-[var(--accent-text)] shadow-[0_8px_24px_rgba(0,0,0,0.18)]">{announce}</p>}
            {problem && <p role="alert" className="anim-pop-in m-0 max-w-[28rem] rounded-2xl border-2 border-[var(--danger)] bg-[var(--card)] p-3 text-sm font-bold text-[var(--danger)] shadow-[0_8px_24px_rgba(0,0,0,0.18)]">{problem}</p>}
          </div>
        )}

        {error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-sm font-bold text-[var(--danger)]">
            <span className="min-w-[12rem] flex-1">{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => load()}>Reintentar</Button>
          </div>
        )}

        {!data && !error && <p className="m-0 py-8 text-center text-sm text-[var(--muted)]" role="status">Cargando pedidos…</p>}
        {data && counts.all === 0 && <EmptyState filtered={false} searching={Boolean(search)} />}

        {data && counts.all > 0 && (
          <DndContext
            id="orders-board"
            sensors={sensors}
            collisionDetection={collisionDetection}
            autoScroll={{ acceleration: 3, interval: 8, threshold: { x: 0, y: 0.2 } }}
            accessibility={{ announcements, screenReaderInstructions }}
            onDragStart={onDragStart}
            onDragOver={({ over }) => setOverId(over?.id ?? null)}
            onDragEnd={onDragEnd}
            onDragCancel={onDragCancel}
          >
            {data.openTruncated && (
              <p className="m-0 text-xs text-[var(--muted)]">Hay muchos pedidos abiertos: se muestran los más recientes. Usa la vista Lista para verlos todos.</p>
            )}
            <p className="m-0 text-xs text-[var(--muted)]">
              {isDesktop
                ? 'Arrastra una tarjeta a otra columna para cambiar su estado. También puedes usar el menú ⋯ de la tarjeta.'
                : 'Mantén pulsado un pedido y arrástralo a otra sección (aunque esté plegada). También puedes usar el menú ⋯ de la tarjeta.'}
            </p>

            <div className="grid min-w-0 gap-3 md:grid-cols-3" aria-label="Tablero de pedidos">
              {ORDER_STATUSES.map((status) => {
                const list = columns[status];
                const closed = CLOSED.includes(status);
                return (
                  <BoardColumn
                    key={status}
                    status={status}
                    count={counts[status]}
                    isDesktop={isDesktop}
                    open={isDesktop || openSections.includes(status)}
                    onToggle={() => toggleSection(status)}
                    dropping={Boolean(draggingId) && overId === status && activeOrder?.status !== status}
                    highlightNew={status === 'nuevo' && counts.nuevo > 0}
                  >
                    {list.length === 0 && (
                      <li className="px-2 py-6 text-center text-sm text-[var(--muted)]">{EMPTY_TEXT[status]}</li>
                    )}
                    {list.map((order) => (
                      <BoardCard
                        key={order.id}
                        order={order}
                        now={now}
                        dragging={draggingId === order.id}
                        highlight={highlights[order.id]}
                        onOpen={() => { onSeen?.(order.id); setSelectedId(order.id); }}
                        onMove={(to) => move(order, to, { focus: 'open' })}
                      />
                    ))}
                    {closed && counts[status] - list.length > 0 && (
                      <li className="grid">
                        <Button type="button" variant="outline" size="sm" onClick={() => showMore(status)} disabled={loading}>
                          Ver más ({counts[status] - list.length})
                        </Button>
                      </li>
                    )}
                  </BoardColumn>
                );
              })}
            </div>

            <DragOverlay dropAnimation={null}>
              {activeOrder ? (
                <div style={{ width: dragWidth || undefined }} className="pointer-events-none rotate-[1.5deg] opacity-95 shadow-[0_12px_28px_rgba(0,0,0,0.25)]" aria-hidden="true">
                  <CardFace order={activeOrder} now={now} floating />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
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

// Columna (escritorio) o sección plegable (móvil). Es destino de soltado completo, plegada o no.
function BoardColumn({ status, count, isDesktop, open, onToggle, dropping, highlightNew, children }) {
  const { setNodeRef } = useDroppable({ id: status });
  const previous = useRef(count);
  const bumped = previous.current !== count;
  useEffect(() => { previous.current = count; }, [count]);
  const meta = ORDER_STATUS_META[status];
  const bodyId = `board-body-${status}`;

  const heading = (
    <>
      <OrderStatusBadge status={status} />
      <span className="flex items-center gap-2">
        <span key={count} className={`text-sm font-extrabold tabular-nums text-[var(--muted)] ${bumped ? 'anim-bump' : ''}`} aria-label={`${count} pedidos`}>{count}</span>
        {!isDesktop && <ChevronDown className={`h-5 w-5 text-[var(--muted)] transition-transform duration-200 ease-out ${open ? 'rotate-180' : ''}`} strokeWidth={2} aria-hidden="true" />}
      </span>
    </>
  );

  return (
    <section
      ref={setNodeRef}
      data-column={status}
      aria-label={`${meta.label}: ${count}`}
      className={`flex min-w-0 flex-col rounded-2xl border-2 transition-[border-color,background-color] duration-150 ${
        dropping
          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
          : highlightNew ? 'border-[var(--accent)] bg-[var(--surface-strong)]' : 'border-[var(--border)] bg-[var(--surface-strong)]'
      }`}
    >
      {isDesktop ? (
        <header className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">{heading}</header>
      ) : (
        <h3 className="m-0">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={bodyId}
            className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {heading}
          </button>
        </h3>
      )}
      {open && (
        <ul
          id={bodyId}
          className="m-0 grid min-h-[5rem] list-none grid-cols-[minmax(0,1fr)] content-start gap-2 p-2 pt-0 md:max-h-[18rem] md:overflow-y-auto"
          aria-label={`Pedidos en ${meta.label}`}
        >
          {children}
        </ul>
      )}
    </section>
  );
}

function BoardCard({ order, now, dragging, highlight, onOpen, onMove }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef } = useDraggable({ id: order.id });
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      onContextMenu={(e) => e.preventDefault()} // pulsación larga en táctil: sin menú contextual del navegador
      className={`select-none [-webkit-touch-callout:none] ${dragging ? 'opacity-40' : ''}`}
    >
      <CardFace
        order={order}
        now={now}
        onOpen={onOpen}
        onMove={onMove}
        highlight={highlight}
        gripProps={{ ref: setActivatorNodeRef, ...attributes }}
      />
    </li>
  );
}

// Cara de la tarjeta (también la que flota durante el arrastre, sin controles).
function CardFace({ order, now, onOpen, onMove, gripProps, highlight, floating = false }) {
  const isNew = order.status === 'nuevo';
  const edited = order.editCount > 0;
  const who = order.customerName || 'Cliente sin nombre';
  const next = ORDER_NEXT_STATUS[order.status];
  const tone = isNew ? 'border-[var(--accent)]' : edited && !CLOSED.includes(order.status) ? 'border-[var(--info)]' : 'border-[var(--border)]';
  const stop = (e) => e.stopPropagation(); // el menú no inicia arrastres

  return (
    <div className={`relative rounded-xl border-2 bg-[var(--card)] ${tone} ${highlight ? 'order-flash' : ''}`}>
      {floating ? (
        <span className="absolute inset-y-0 left-0 flex w-7 items-center justify-center text-[var(--muted)]"><GripVertical className="h-4 w-4" strokeWidth={2} aria-hidden="true" /></span>
      ) : (
        <button
          type="button"
          {...gripProps}
          data-grip-order={order.id}
          aria-label={`Mover pedido ${order.number}: Espacio para levantarlo`}
          className="absolute inset-y-0 left-0 flex w-7 cursor-grab items-center justify-center rounded-l-[10px] text-[var(--muted)] touch-manipulation hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        data-open-order={order.id}
        onClick={onOpen}
        tabIndex={floating ? -1 : undefined}
        aria-label={`Pedido ${order.number}${order.label ? `, ${order.label}` : ''}, ${who}, ${money(order.total)}${edited ? ', editado por el cliente' : ''}. Ver detalle`}
        className="block w-full rounded-xl py-3 pl-8 pr-3 text-left transition-[background-color] duration-150 hover:bg-[var(--accent-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-extrabold">
            <span className="tabular-nums">#{order.number}</span>
            {order.label && <span className="font-bold text-[var(--muted)]"> · {order.label}</span>}
          </span>
          <span className="flex-shrink-0 text-sm font-extrabold tabular-nums">{money(order.total)}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 pr-9 text-sm font-bold">
          <span className="min-w-0 truncate">{who}</span>
          {order.customerPhone && <Phone className="h-3.5 w-3.5 flex-shrink-0 text-[var(--muted)]" strokeWidth={2} aria-label="Con teléfono" />}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 pr-9 text-xs text-[var(--muted)]">
          {ORDER_WAIT_THRESHOLDS_MIN[order.status] ? (
            <WaitChip order={order} now={now} />
          ) : (
            <time dateTime={new Date(order.createdAt).toISOString()}>{relativeTime(order.createdAt, now)}</time>
          )}
          <span aria-hidden="true">·</span>
          <span>{order.itemCount} {order.itemCount === 1 ? 'producto' : 'productos'}</span>
          {highlight && (
            <Badge variant="outline" className="whitespace-nowrap border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]">
              {highlight === 'edited' ? 'Recién actualizado' : 'Recién llegado'}
            </Badge>
          )}
          {edited && (
            <Badge variant="outline" className="gap-1 whitespace-nowrap border-transparent bg-[var(--info-soft)] text-[var(--info)]">
              <Pencil className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
              Editado{order.lastEditedAt ? ` ${relativeTime(order.lastEditedAt, now)}` : ''}
            </Badge>
          )}
        </span>
      </button>

      {/* Respaldo accesible: menú discreto (select nativo bajo un icono) */}
      {!floating && (
        <label
          onMouseDown={stop}
          onTouchStart={stop}
          onKeyDown={stop}
          className="absolute bottom-1.5 right-1.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] transition-[color,background-color] duration-100 focus-within:ring-2 focus-within:ring-ring hover:text-[var(--accent-text)]"
        >
          <MoreHorizontal className="pointer-events-none h-5 w-5" strokeWidth={2} aria-hidden="true" />
          <select
            value=""
            aria-label={`Mover pedido ${order.number} a otro estado`}
            onChange={(e) => { if (e.target.value) onMove(e.target.value); }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            <option value="" disabled>Mover a…</option>
            {ORDER_STATUSES.filter((s) => s !== order.status).map((s) => (
              <option key={s} value={s}>{s === next ? `Avanzar a ${ORDER_STATUS_META[s].label}` : `Mover a ${ORDER_STATUS_META[s].label}`}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

// Tiempo de espera visible en Nuevo/Confirmado/Preparando: gris normal, ámbar y rojo al pasar los
// umbrales de ORDER_WAIT_THRESHOLDS_MIN (app/lib/order-status.js). Nunca solo color: lleva texto.
const WAIT_TONE = {
  ok: 'text-[var(--muted)]',
  warn: 'rounded-md border border-[var(--highlight)] bg-[var(--highlight-soft)] px-1.5 font-extrabold text-[var(--text)]',
  alert: 'rounded-md border border-[var(--danger)] bg-[var(--danger-soft)] px-1.5 font-extrabold text-[var(--danger)]',
};
function WaitChip({ order, now }) {
  const level = orderWaitLevel(order.status, order.createdAt, now);
  return (
    <span data-wait={level} className={`inline-flex items-center gap-1 ${WAIT_TONE[level]}`}>
      <Clock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      <time dateTime={new Date(order.createdAt).toISOString()}>{shortAgo(order.createdAt, now)}</time>
      {level !== 'ok' && <span className="sr-only">{level === 'alert' ? ': lleva mucho tiempo esperando' : ': lleva un rato esperando'}</span>}
    </span>
  );
}
