'use client';

import { Search, X } from 'lucide-react';
import { Input } from '@/app/components/ui/input';

export const ORDERS_SEARCH_MAX = 60;

// Buscador de pedidos (tablero y lista): # de pedido, cliente, nombre del pedido, teléfono o producto.
// La búsqueda se hace en el servidor (con retraso de ~300 ms desde OrdersClient).
export default function OrdersSearch({ value, onChange, resultCount, active }) {
  return (
    <div className="space-y-1.5">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
        <label htmlFor="orders-search" className="sr-only">Buscar pedidos</label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" strokeWidth={1.75} aria-hidden="true" />
        <Input
          id="orders-search"
          name="q"
          type="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={ORDERS_SEARCH_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange(''); } }}
          placeholder="Buscar por # de pedido, cliente, teléfono o producto…"
          className="pl-11 pr-11 [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Limpiar búsqueda"
            className="icon-btn hit absolute right-1.5 top-1/2 -translate-y-1/2"
          >
            <X aria-hidden="true" />
          </button>
        )}
      </form>
      {active && (
        <p role="status" className="m-0 text-xs font-bold text-[var(--muted)]">
          {typeof resultCount === 'number'
            ? `${resultCount} ${resultCount === 1 ? 'coincidencia' : 'coincidencias'} para “${value.trim()}”`
            : 'Buscando…'}
          {' · '}
          <button type="button" onClick={() => onChange('')} className="hit font-extrabold text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:underline">Limpiar búsqueda</button>
        </p>
      )}
    </div>
  );
}
