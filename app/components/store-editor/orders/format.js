// Formato de dinero y fechas de la vista de pedidos (es-MX).
export const money = (n) =>
  `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function dateTime(value) {
  return new Date(value).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

const RTF = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

// "hace 5 min", "hace 3 h", "ayer"; pasados 7 días muestra la fecha.
export function relativeTime(value, now = Date.now()) {
  const diff = new Date(value).getTime() - now;
  const seconds = Math.round(diff / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return 'hace un momento';
  if (abs < 3600) return RTF.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return RTF.format(Math.round(seconds / 3600), 'hour');
  if (abs < 7 * 86400) return RTF.format(Math.round(seconds / 86400), 'day');
  return dateTime(value);
}

// Resumen en texto plano para copiar/pegar (WhatsApp, nota, impresión).
export function orderSummary(order) {
  const lines = [`Pedido #${order.number}${order.label ? ` · ${order.label}` : ''} — ${dateTime(order.createdAt)}`];
  if (order.customerName) lines.push(`Cliente: ${order.customerName}`);
  if (order.customerPhone) lines.push(`Teléfono: ${order.customerPhone}`);
  lines.push('');
  for (const item of order.items) {
    const label = item.label ? ` (${item.label})` : '';
    lines.push(`• ${item.name}${label} x${item.quantity} — ${money(item.lineTotal)}`);
  }
  lines.push('', `Total: ${money(order.total)}`);
  if (order.savings > 0) lines.push(`Ahorro: ${money(order.savings)}`);
  if (order.address) lines.push('', `Dirección: ${order.address}`);
  if (order.addressRef) lines.push(`Referencias: ${order.addressRef}`);
  if (order.note) lines.push('', `Nota del cliente: ${order.note}`);
  return lines.join('\n');
}

// Tiempo transcurrido en corto para las tarjetas: "hace 25 min", "hace 3 h", "hace 2 d".
export function shortAgo(value, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
}
