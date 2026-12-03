'use client';

import { LayoutGrid, List, RefreshCw } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import AlertsMenu from './AlertsMenu';

const VIEW = 'inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm transition-[background-color,color] duration-100 ease-out hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const VIEW_ON = 'bg-[var(--accent-soft)] font-extrabold text-[var(--accent-text)]';
const VIEW_OFF = 'bg-transparent font-bold text-[var(--muted)]';

// Cabecera común de la pestaña Pedidos: título + total, selector Tablero | Lista y "Actualizar".
export default function OrdersToolbar({ view, onViewChange, count, loading, onRefresh }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="m-0 text-lg font-extrabold">
        Pedidos
        {typeof count === 'number' && <span className="ml-2 text-sm font-bold text-[var(--muted)] tabular-nums">{count}</span>}
      </h2>
      <div className="flex items-center gap-1">
        <AlertsMenu />
        <div role="group" aria-label="Tipo de vista" className="flex items-center gap-1">
          {[
            { key: 'board', label: 'Tablero', Icon: LayoutGrid },
            { key: 'list', label: 'Lista', Icon: List },
          ].map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => onViewChange(key)}
              aria-pressed={view === key}
              className={`${VIEW} ${view === key ? VIEW_ON : VIEW_OFF}`}
            >
              <Icon className="h-4 w-4" strokeWidth={view === key ? 2 : 1.5} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Actualizar pedidos"
          className="h-10 w-10 p-0"
        >
          <RefreshCw className={loading ? 'animate-spin' : ''} strokeWidth={2} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
