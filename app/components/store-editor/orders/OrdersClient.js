'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ORDER_ALERT_EVENT } from '../orderEvents';
import OrdersBoard from './OrdersBoard';
import OrdersList from './OrdersList';

const VIEW_KEY = 'tiendatap_orders_view';
const SEARCH_DEBOUNCE_MS = 300;
const HIGHLIGHT_MS = 15_000;

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// Pestaña Pedidos: Tablero (por defecto) o Lista. La preferencia vive en localStorage (por navegador).
// Aquí viven lo que comparten las dos vistas: la búsqueda y el resaltado de pedidos recién llegados.
export default function OrdersClient({ vendorId, role, defaultDial }) {
  const [view, setView] = useState(null); // null hasta leer la preferencia (evita parpadeo/hidratación)
  const [query, setQuery] = useState('');
  const search = useDebounced(query.trim(), SEARCH_DEBOUNCE_MS);
  const [highlights, setHighlights] = useState({}); // { [orderId]: 'created' | 'edited' }
  const [alertTick, setAlertTick] = useState(0); // cambia al llegar un aviso: las vistas se refrescan
  const timers = useRef(new Map());

  useEffect(() => {
    let saved = 'board';
    try {
      if (localStorage.getItem(VIEW_KEY) === 'list') saved = 'list';
    } catch {
      // sin localStorage: tablero
    }
    setView(saved);
  }, []);

  // Pedido nuevo o editado por el cliente (lo detecta OrderAlerts): refresca y resalta la tarjeta un rato.
  useEffect(() => {
    const onAlert = (event) => {
      const orders = event.detail?.orders || [];
      setHighlights((prev) => {
        const next = { ...prev };
        orders.forEach((o) => { next[o.id] = o.kind; });
        return next;
      });
      orders.forEach((o) => {
        clearTimeout(timers.current.get(o.id));
        timers.current.set(o.id, setTimeout(() => {
          setHighlights((prev) => { const { [o.id]: _gone, ...rest } = prev; return rest; });
          timers.current.delete(o.id);
        }, HIGHLIGHT_MS));
      });
      setAlertTick((n) => n + 1);
    };
    const pending = timers.current;
    window.addEventListener(ORDER_ALERT_EVENT, onAlert);
    return () => { window.removeEventListener(ORDER_ALERT_EVENT, onAlert); pending.forEach((t) => clearTimeout(t)); };
  }, []);

  const changeView = (next) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // la preferencia solo dura esta visita
    }
  };

  // Al abrir el detalle de un pedido resaltado, deja de resaltarse.
  const clearHighlight = useCallback((id) => {
    setHighlights((prev) => { if (!(id in prev)) return prev; const { [id]: _gone, ...rest } = prev; return rest; });
  }, []);

  if (!view) return <p className="m-0 py-8 text-center text-sm text-[var(--muted)]" role="status">Cargando pedidos…</p>;
  const Component = view === 'list' ? OrdersList : OrdersBoard;
  return (
    <Component
      vendorId={vendorId}
      role={role}
      defaultDial={defaultDial}
      view={view}
      onViewChange={changeView}
      query={query}
      onQueryChange={setQuery}
      search={search}
      highlights={highlights}
      onSeen={clearHighlight}
      alertTick={alertTick}
    />
  );
}
