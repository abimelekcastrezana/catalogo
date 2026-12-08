'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, MapPin, MessageCircle, Pencil, Phone, StickyNote } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/app/components/ui/sheet';
import { Button } from '@/app/components/ui/button';
import { ORDER_STATUSES, ORDER_STATUS_META, orderStatusLabel } from '@/app/lib/order-status';
import { ORDER_MAX_LENGTHS, whatsappLink } from '@/app/lib/orders';
import OrderStatusBadge from './OrderStatusBadge';
import { dateTime, money, orderSummary } from './format';

// Siguiente paso natural del flujo (el vendedor puede saltar a cualquier estado con el selector).
const NEXT_STATUS = { nuevo: 'confirmado', confirmado: 'preparando', preparando: 'listo', listo: 'entregado' };

const SECTION_TITLE = 'm-0 mb-2 text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]';

// Detalle de un pedido en hoja lateral: cliente, productos, estado, nota interna e historial.
// `orderId` null = cerrada. `onUpdated(order, counts)` avisa a la lista tras cada cambio.
export default function OrderDetailSheet({ apiBase, orderId, defaultDial, onClose, onUpdated }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const noticeTimer = useRef(null);

  useEffect(() => {
    if (!orderId) return undefined;
    let cancelled = false;
    setOrder(null);
    setError('');
    setNotice('');
    (async () => {
      try {
        const res = await fetch(`${apiBase}/${orderId}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const { order: loaded } = await res.json();
        if (cancelled) return;
        setOrder(loaded);
        setNoteDraft(loaded.vendorNote || '');
        setPhoneDraft(loaded.customerPhone || '');
      } catch {
        if (!cancelled) setError('No pudimos cargar este pedido. Cierra e inténtalo de nuevo.');
      }
    })();
    return () => { cancelled = true; };
  }, [apiBase, orderId]);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const flash = (message) => {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 3500);
  };

  // PATCH de estado y/o nota. El servidor devuelve el pedido ya actualizado (con su historial).
  const save = async (changes, successMessage) => {
    if (!order || saving) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`${apiBase}/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo guardar');
      setOrder(data.order);
      setNoteDraft(data.order.vendorNote || '');
      setPhoneDraft(data.order.customerPhone || '');
      onUpdated(data.order, data.counts);
      flash(successMessage);
    } catch (e) {
      setError(e.message === 'Failed to fetch' ? 'Sin conexión. No se guardó el cambio.' : e.message);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = (status) => {
    if (!order || status === order.status) return;
    save({ status }, `Estado actualizado: ${orderStatusLabel(status)}`);
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(orderSummary(order));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('No se pudo copiar. Selecciona el texto manualmente.');
    }
  };

  const next = order ? NEXT_STATUS[order.status] : null;
  const noteChanged = order ? noteDraft.trim() !== (order.vendorNote || '') : false;
  const phoneChanged = order ? phoneDraft.trim() !== (order.customerPhone || '') : false;
  // El botón usa el teléfono GUARDADO (no el borrador): así siempre abre el chat que se ve en pantalla.
  const waLink = order ? whatsappLink(order.customerPhone, defaultDial) : null;

  return (
    <Sheet open={Boolean(orderId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col bg-[var(--bg)] p-0 text-[var(--text)] sm:max-w-[520px]">
        <SheetHeader className="space-y-1 border-b-2 border-[var(--border)] px-5 py-4 pr-16 text-left">
          <SheetTitle className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-[var(--text)]">
            {order ? <>Pedido <span className="tabular-nums">#{order.number}</span>{order.label && <span className="min-w-0 [overflow-wrap:anywhere] font-bold text-[var(--muted)]">· {order.label}</span>}</> : 'Pedido'}
            {order && <OrderStatusBadge status={order.status} />}
          </SheetTitle>
          <SheetDescription className="text-sm text-[var(--muted)]">
            {order ? `Recibido el ${dateTime(order.createdAt)}` : 'Detalle del pedido'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {!order && !error && <p className="m-0 py-8 text-center text-sm text-[var(--muted)]" role="status">Cargando pedido…</p>}
          {error && <p role="alert" className="m-0 rounded-2xl border-2 border-[var(--danger)] bg-[var(--danger-soft)] p-3 text-sm font-bold text-[var(--danger)]">{error}</p>}

          {order && (
            <>
              {order.editCount > 0 && (
                <div role="status" className="flex gap-2 rounded-2xl border-2 border-[var(--info)] bg-[var(--info-soft)] p-3 text-sm text-[var(--text)]">
                  <Pencil className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--info)]" strokeWidth={2} aria-hidden="true" />
                  <p className="m-0">
                    <span className="font-extrabold">Editado por el cliente</span>
                    {order.lastEditedAt && <> el {dateTime(order.lastEditedAt)}</>}
                    {order.editCount > 1 && ` (${order.editCount} veces)`}. Revisa los productos antes de seguir.
                  </p>
                </div>
              )}

              {/* Estado: la acción principal */}
              <section aria-labelledby="order-state-title" className="space-y-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 id="order-state-title" className={SECTION_TITLE}>Estado del pedido</h3>
                {next && (
                  <Button type="button" className="w-full" onClick={() => changeStatus(next)} disabled={saving}>
                    Pasar a {orderStatusLabel(next)} <ArrowRight aria-hidden="true" />
                  </Button>
                )}
                <div className="space-y-1">
                  <label htmlFor="order-status" className="text-xs font-bold text-[var(--muted)]">
                    {next ? 'O elige otro estado' : 'Cambiar estado'}
                  </label>
                  <select
                    id="order-status"
                    name="status"
                    className="select"
                    value={order.status}
                    disabled={saving}
                    onChange={(e) => changeStatus(e.target.value)}
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>{ORDER_STATUS_META[s].label}</option>
                    ))}
                  </select>
                  <p className="m-0 text-xs text-[var(--muted)]">{ORDER_STATUS_META[order.status].hint}</p>
                </div>
                <p role="status" aria-live="polite" className="m-0 min-h-[1.25rem] text-sm font-bold text-[var(--success)]">
                  {notice && <span className="inline-flex items-center gap-1"><Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />{notice}</span>}
                </p>
              </section>

              {/* Cliente */}
              <section aria-labelledby="order-customer-title">
                <h3 id="order-customer-title" className={SECTION_TITLE}>Cliente</h3>
                <div className="space-y-2 text-sm">
                  <p className="m-0 text-base font-extrabold">{order.customerName || 'Cliente sin nombre'}</p>
                  {/* Teléfono: el cliente no está obligado a dejarlo; el vendedor lo completa al ver su chat. */}
                  <div className="space-y-2 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-3">
                    {order.customerPhone ? (
                      waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hit inline-flex items-center gap-1 font-bold text-[var(--accent-text)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:underline"
                        >
                          <MessageCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Escribir por WhatsApp
                        </a>
                      )
                    ) : (
                      <p className="m-0 flex gap-1.5 text-[var(--muted)]">
                        <Phone className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Este cliente te escribe por WhatsApp: busca el mensaje “Pedido #{order.number}”.</span>
                      </p>
                    )}
                    <div className="space-y-1">
                      <label htmlFor="order-customer-phone" className="text-xs font-bold text-[var(--muted)]">Teléfono del cliente</label>
                      <div className="flex gap-2">
                        <input
                          id="order-customer-phone"
                          name="customerPhone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="off"
                          className="input min-w-0 flex-1"
                          maxLength={ORDER_MAX_LENGTHS.customerPhone}
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(e.target.value)}
                          placeholder="Ej. 55 1234 5678…"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-11 self-start"
                          disabled={!phoneChanged || saving}
                          onClick={() => save({ customerPhone: phoneDraft }, phoneDraft.trim() ? 'Teléfono guardado' : 'Teléfono borrado')}
                        >
                          Guardar
                        </Button>
                      </div>
                      <p className="m-0 text-xs text-[var(--muted)]">Complétalo tú al ver su chat; el cliente no lo ve ni lo necesita.</p>
                    </div>
                  </div>
                  {(order.address || order.addressRef) && (
                    <div className="flex gap-1.5">
                      <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--muted)]" strokeWidth={1.75} aria-hidden="true" />
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        {order.address && <p className="m-0">{order.address}</p>}
                        {order.addressRef && <p className="m-0 text-[var(--muted)]">Referencias: {order.addressRef}</p>}
                      </div>
                    </div>
                  )}
                  {order.note && (
                    <div className="flex gap-1.5">
                      <StickyNote className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--muted)]" strokeWidth={1.75} aria-hidden="true" />
                      <p className="m-0 min-w-0 [overflow-wrap:anywhere]">{order.note}</p>
                    </div>
                  )}
                </div>
              </section>

              {/* Productos */}
              <section aria-labelledby="order-items-title">
                <h3 id="order-items-title" className={SECTION_TITLE}>Productos</h3>
                <ul className="m-0 grid list-none gap-2 p-0">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-3">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="m-0 font-extrabold [overflow-wrap:anywhere]">{item.name}</p>
                        {item.label && <p className="m-0 text-xs text-[var(--muted)]">{item.label}</p>}
                        {item.sku && <p className="m-0 text-xs text-[var(--muted)]">SKU {item.sku}</p>}
                        <p className="m-0 mt-0.5 text-xs text-[var(--muted)] tabular-nums">
                          {item.quantity} × {item.discountPercent > 0 && <s className="mr-1">{money(item.listPrice)}</s>}
                          {money(item.unitPrice)}
                          {item.discountPercent > 0 && ` (${item.discountPercent}% de descuento)`}
                        </p>
                      </div>
                      <span className="flex-shrink-0 text-sm font-extrabold tabular-nums">{money(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <dl className="m-0 mt-3 space-y-1 text-sm tabular-nums">
                  {order.savings > 0 && (
                    <>
                      <div className="flex justify-between"><dt className="text-[var(--muted)]">Subtotal</dt><dd className="m-0">{money(order.subtotal)}</dd></div>
                      <div className="flex justify-between"><dt className="text-[var(--muted)]">Ahorro</dt><dd className="m-0 font-bold text-[var(--success)]">−{money(order.savings)}</dd></div>
                    </>
                  )}
                  <div className="flex justify-between text-lg font-extrabold"><dt>Total</dt><dd className="m-0">{money(order.total)}</dd></div>
                </dl>
                <Button type="button" variant="ghost" size="sm" className="mt-1 -ml-3" onClick={copySummary}>
                  {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  <span aria-live="polite">{copied ? 'Resumen copiado' : 'Copiar resumen'}</span>
                </Button>
              </section>

              {/* Nota interna */}
              <section aria-labelledby="order-note-title" className="space-y-2">
                <h3 id="order-note-title" className={SECTION_TITLE}>Nota interna</h3>
                <label htmlFor="order-vendor-note" className="sr-only">Nota interna (el cliente no la ve)</label>
                <textarea
                  id="order-vendor-note"
                  name="vendorNote"
                  className="input min-h-[96px] resize-y"
                  rows={3}
                  maxLength={ORDER_MAX_LENGTHS.vendorNote}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Ej. Pagará en efectivo, llamar antes de llegar…"
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="m-0 text-xs text-[var(--muted)]">Solo tú la ves; el cliente no.</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!noteChanged || saving}
                    onClick={() => save({ vendorNote: noteDraft }, 'Nota guardada')}
                  >
                    Guardar nota
                  </Button>
                </div>
              </section>

              {/* Historial */}
              <section aria-labelledby="order-history-title">
                <h3 id="order-history-title" className={SECTION_TITLE}>Historial</h3>
                <ol className="m-0 grid list-none gap-2 p-0 text-sm">
                  {[...order.events].reverse().map((event) => (
                    <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-bold">
                        {event.kind === 'edited'
                          ? 'Editado por el cliente'
                          : event.kind === 'details'
                          ? 'Datos actualizados'
                          : event.fromStatus ? `${orderStatusLabel(event.fromStatus)} → ${orderStatusLabel(event.toStatus)}` : 'Pedido recibido'}
                        {event.kind === 'edited' && event.fromStatus !== event.toStatus && ` (${orderStatusLabel(event.fromStatus)} → ${orderStatusLabel(event.toStatus)})`}
                      </span>
                      <time className="text-xs text-[var(--muted)] tabular-nums" dateTime={new Date(event.createdAt).toISOString()}>{dateTime(event.createdAt)}</time>
                      {event.byAgent && (
                        <span className="w-full text-xs text-[var(--muted)] [overflow-wrap:anywhere]">
                          Por un agente{event.agentName ? ` (${event.agentName})` : ''}
                          {event.kind === 'details' && event.note ? ` · ${event.note}` : ''}
                        </span>
                      )}
                      {event.kind === 'edited' && event.note && (
                        <span className="w-full text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{event.note.replace('Editado por el cliente: ', '')}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
