'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, X } from 'lucide-react';
import { apiBaseFor } from './roles';
import { ALERTS_POLL_HIDDEN_MS, ALERTS_POLL_VISIBLE_MS, ORDER_ALERT_EVENT } from './orderEvents';
import { armAudio, notificationsSupported, playAlertSound, readAlertPrefs } from './alerts';

const TOAST_MS = 10_000;
const FLASH_MS = 3_000;
const MAX_NOTIFICATIONS = 3;
const money = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Último momento de actividad del cliente (alta o edición) que ya se avisó, por tienda. Si
// localStorage no existe se guarda en memoria (solo esa visita).
const seenKey = (vendorId) => `tiendatap_orders_seen_${vendorId}`;

const activityOf = (order) => Date.parse(order.lastEditedAt || order.createdAt);

// Detecta pedidos nuevos y editados por el cliente mientras CUALQUIER pestaña de "Editar tienda" está
// abierta: consulta el resumen cada ~15 s (cada 60 s con la pestaña oculta) y avisa con sonido,
// título de la pestaña, notificación del navegador (si se activó), aviso en pantalla y destello.
// Los pedidos que el propio vendedor mueve de estado no avisan (solo cuenta la actividad del cliente).
export function useOrderAlerts({ vendorId, role, ordersHref }) {
  const [newCount, setNewCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [flash, setFlash] = useState(0);
  const markerRef = useRef(null); // respaldo en memoria
  const unseenRef = useRef(0);
  const baseTitleRef = useRef(null);
  const toastTimer = useRef(null);
  const ordersHrefRef = useRef(ordersHref);
  ordersHrefRef.current = ordersHref;

  const readMarker = useCallback(() => {
    try {
      const raw = localStorage.getItem(seenKey(vendorId));
      if (raw !== null) return Number(raw);
    } catch { /* memoria */ }
    return markerRef.current;
  }, [vendorId]);
  const writeMarker = useCallback((value) => {
    markerRef.current = value;
    try { localStorage.setItem(seenKey(vendorId), String(value)); } catch { /* memoria */ }
  }, [vendorId]);

  const restoreTitle = useCallback(() => {
    unseenRef.current = 0;
    if (baseTitleRef.current !== null) { document.title = baseTitleRef.current; baseTitleRef.current = null; }
  }, []);

  const trigger = useCallback((alerts) => {
    const prefs = readAlertPrefs();
    const away = document.hidden || !document.hasFocus();
    const created = alerts.filter((a) => a.kind === 'created');
    const kind = created.length ? 'created' : 'edited';

    // (a) sonido discreto, solo si el usuario ya interactuó con la página
    if (prefs.sound) playAlertSound(kind);

    // (b) título de la pestaña del navegador: "(2) Pedidos · …"
    if (away) {
      unseenRef.current += alerts.length;
      if (baseTitleRef.current === null) baseTitleRef.current = document.title;
      document.title = `(${unseenRef.current}) Pedidos · ${baseTitleRef.current.replace(/^\(\d+\) Pedidos · /, '')}`;
    }

    // (c) notificación del navegador, solo si el usuario la activó y no está mirando el panel
    if (prefs.notify && notificationsSupported() && Notification.permission === 'granted' && away) {
      alerts.slice(0, MAX_NOTIFICATIONS).forEach((a) => {
        const who = a.customerName ? ` · ${a.customerName}` : '';
        const title = a.kind === 'created' ? `Pedido nuevo #${a.number}${who}` : `Pedido #${a.number} actualizado${who}`;
        try {
          const n = new Notification(title, { body: `${money(a.total)}${a.label ? ` · ${a.label}` : ''}`, tag: `tiendatap-order-${a.id}-${a.kind}` });
          n.onclick = () => { window.focus(); window.location.href = ordersHrefRef.current; n.close(); };
        } catch { /* el navegador no deja crearla */ }
      });
    }

    // (d) aviso en pantalla + destello de la pestaña Pedidos
    const first = alerts[0];
    const text = alerts.length > 1
      ? `${alerts.length} pedidos nuevos o actualizados`
      : first.kind === 'created' ? `Pedido nuevo #${first.number}${first.customerName ? ` · ${first.customerName}` : ''}` : `Pedido #${first.number} actualizado${first.customerName ? ` · ${first.customerName}` : ''}`;
    setToast({ key: Date.now(), text, detail: alerts.length === 1 ? `${money(first.total)}${first.label ? ` · ${first.label}` : ''}` : '', kind });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
    setFlash((n) => n + 1);

    // la vista abierta (tablero/lista) se refresca y resalta las tarjetas
    window.dispatchEvent(new CustomEvent(ORDER_ALERT_EVENT, { detail: { orders: alerts.map((a) => ({ id: a.id, number: a.number, kind: a.kind })) } }));
  }, []);

  const detect = useCallback((recent, serverNow) => {
    const marker = readMarker();
    if (marker === null || !Number.isFinite(marker)) { writeMarker(Date.parse(serverNow) || Date.now()); return; } // primera vez: nada "nuevo"
    const fresh = recent.filter((o) => activityOf(o) > marker);
    if (!fresh.length) return;
    writeMarker(Math.max(...fresh.map(activityOf)));
    trigger(fresh.map((o) => ({ ...o, kind: Date.parse(o.createdAt) > marker ? 'created' : 'edited' })).reverse());
  }, [readMarker, writeMarker, trigger]);

  useEffect(() => {
    if (!vendorId) return undefined;
    let cancelled = false;
    let timer = null;
    const url = `${apiBaseFor(role)}/${vendorId}/orders?summary=1`;

    const poll = async () => {
      clearTimeout(timer);
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok && !cancelled) {
          const data = await res.json();
          setNewCount(Number(data.counts?.nuevo) || 0);
          detect(data.recent || [], data.serverNow);
        }
      } catch { /* sin red: se reintenta */ }
      if (!cancelled) timer = setTimeout(poll, document.hidden ? ALERTS_POLL_HIDDEN_MS : ALERTS_POLL_VISIBLE_MS);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') { restoreTitle(); poll(); }
    };
    const onFocus = () => restoreTitle();
    // El sonido solo puede sonar tras un gesto del usuario.
    const arm = () => armAudio();
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(toastTimer.current);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      restoreTitle();
    };
  }, [vendorId, role, detect, restoreTitle]);

  // El contador de la pestaña también lo actualiza la vista de pedidos (ORDER_COUNTS_EVENT).
  return { newCount, setNewCount, toast, dismissToast: () => setToast(null), flash };
}

// Aviso en pantalla (arriba a la derecha; en móvil, arriba al centro).
export function OrderAlertToast({ toast, ordersHref, onDismiss }) {
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-4 top-4 z-40 flex justify-center sm:inset-x-auto sm:right-4 sm:justify-end">
      <div
        key={toast.key}
        role="status"
        aria-live="polite"
        className="anim-pop-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border-2 border-[var(--accent)] bg-[var(--card)] p-3 shadow-[0_12px_28px_rgba(0,0,0,0.22)]"
      >
        <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Bell className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-extrabold">{toast.text}</p>
          {toast.detail && <p className="m-0 text-xs text-[var(--muted)]">{toast.detail}</p>}
          <Link href={ordersHref} onClick={onDismiss} className="hit mt-1 inline-block text-sm font-extrabold text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:underline">
            Ver pedidos
          </Link>
        </div>
        <button type="button" onClick={onDismiss} aria-label="Cerrar aviso" className="icon-btn hit flex-shrink-0">
          <X aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
