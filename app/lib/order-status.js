// Estados de un pedido (v1). Puro: lo usan el servidor (validación) y la UI (etiquetas/colores).
// Flujo normal: nuevo → confirmado → preparando → listo → entregado; cancelado en cualquier punto.
// Desde la UI el vendedor puede pasar a cualquier estado.
export const ORDER_STATUSES = ['nuevo', 'confirmado', 'preparando', 'listo', 'entregado', 'cancelado'];
export const DEFAULT_ORDER_STATUS = 'nuevo';

// `tone`: clases de Tailwind sobre variables del tema (texto + fondo suave + borde); `icon` es el
// nombre del icono de lucide-react (se resuelve en la UI para que este módulo siga siendo puro).
export const ORDER_STATUS_META = {
  nuevo: {
    label: 'Nuevo',
    hint: 'Recién llegó; falta revisarlo.',
    icon: 'Sparkles',
    tone: 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]',
  },
  confirmado: {
    label: 'Confirmado',
    hint: 'Ya hablaste con el cliente.',
    icon: 'CircleCheck',
    tone: 'border-transparent bg-[var(--info-soft)] text-[var(--info)]',
  },
  preparando: {
    label: 'Preparando',
    hint: 'Se está armando el pedido.',
    icon: 'ChefHat',
    tone: 'border-[var(--highlight)] bg-[var(--highlight-soft)] text-[var(--text)]',
  },
  listo: {
    label: 'Listo / en camino',
    hint: 'Listo para recoger o ya va en camino.',
    icon: 'PackageCheck',
    tone: 'border-transparent bg-[var(--success-soft)] text-[var(--success)]',
  },
  entregado: {
    label: 'Entregado',
    hint: 'El cliente ya lo recibió.',
    icon: 'BadgeCheck',
    tone: 'border-[var(--success)] bg-transparent text-[var(--success)]',
  },
  cancelado: {
    label: 'Cancelado',
    hint: 'El pedido no se llevó a cabo.',
    icon: 'CircleX',
    tone: 'border-transparent bg-[var(--danger-soft)] text-[var(--danger)]',
  },
};

export function isOrderStatus(value) {
  return ORDER_STATUSES.includes(value);
}

export function orderStatusLabel(status) {
  return ORDER_STATUS_META[status]?.label || status;
}

// Siguiente paso natural del flujo (el vendedor puede saltar a cualquier estado).
export const ORDER_NEXT_STATUS = { nuevo: 'confirmado', confirmado: 'preparando', preparando: 'listo', listo: 'entregado' };

// Tiempo de espera (minutos desde que llegó el pedido) tras el cual la tarjeta del tablero se
// marca en ámbar y en rojo: [ámbar, rojo]. Solo aplica a los estados "en espera". Fáciles de cambiar.
export const ORDER_WAIT_THRESHOLDS_MIN = {
  nuevo: [15, 60],
  confirmado: [30, 120],
  preparando: [45, 180],
};

// 'ok' | 'warn' | 'alert' según cuánto lleva esperando el pedido en ese estado.
export function orderWaitLevel(status, createdAt, now = Date.now()) {
  const limits = ORDER_WAIT_THRESHOLDS_MIN[status];
  if (!limits) return 'ok';
  const minutes = (now - new Date(createdAt).getTime()) / 60000;
  if (minutes >= limits[1]) return 'alert';
  if (minutes >= limits[0]) return 'warn';
  return 'ok';
}
