'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import {
  armAudio, notificationPermission, notificationsSupported, playAlertSound,
  requestNotificationPermission, useAlertPrefs, writeAlertPrefs,
} from '../alerts';

function Row({ id, title, hint, on, onClick, disabled }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p id={`${id}-label`} className="m-0 text-sm font-extrabold">{title}</p>
        <p className="m-0 text-xs text-[var(--muted)]">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={onClick}
        className={`hit relative mt-0.5 h-6 w-11 flex-shrink-0 rounded-full border-2 transition-[background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${on ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--border-strong)] bg-[var(--surface-strong)]'}`}
      >
        <span aria-hidden="true" className={`absolute top-0.5 h-4 w-4 rounded-full bg-[var(--card)] shadow transition-[left] duration-150 ${on ? 'left-[22px]' : 'left-0.5'}`} />
        <span className="sr-only">{on ? 'Activado' : 'Desactivado'}</span>
      </button>
    </div>
  );
}

// Control "Avisos" (campana): sonido y notificaciones del navegador para pedidos nuevos o editados.
// El permiso de notificaciones se pide SOLO al activar el interruptor, nunca al cargar la página.
export default function AlertsMenu() {
  const prefs = useAlertPrefs();
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState('default');
  const [message, setMessage] = useState('');
  const rootRef = useRef(null);

  useEffect(() => { setPermission(notificationPermission()); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const supported = notificationsSupported();
  const anyOn = prefs.sound || (prefs.notify && permission === 'granted');

  const toggleSound = () => {
    armAudio(); // un clic del usuario: ya se puede reproducir sonido
    const next = !prefs.sound;
    writeAlertPrefs({ ...prefs, sound: next });
    if (next) setTimeout(() => playAlertSound('created'), 80); // vista previa al activarlo
  };

  const toggleNotify = async () => {
    setMessage('');
    if (prefs.notify) { writeAlertPrefs({ ...prefs, notify: false }); return; }
    const result = await requestNotificationPermission(); // aquí (y solo aquí) se pide el permiso
    setPermission(result);
    if (result === 'granted') writeAlertPrefs({ ...prefs, notify: true });
    else setMessage(result === 'denied'
      ? 'El navegador tiene bloqueadas las notificaciones de este sitio. Actívalas en la configuración del navegador.'
      : 'No se activaron las notificaciones.');
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Avisos de pedidos: ${anyOn ? 'activados' : 'desactivados'}`}
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-[background-color,color] duration-100 hover:text-[var(--accent-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${open ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]' : 'text-[var(--muted)]'}`}
      >
        {anyOn ? <Bell className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> : <BellOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
        <span className="max-sm:sr-only">Avisos</span>
      </button>
      {open && (
        <div role="group" aria-label="Avisos de pedidos" className="anim-pop-in absolute top-full z-30 mt-2 max-sm:left-0 sm:right-0 w-[min(20rem,calc(100vw-2rem))] space-y-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_12px_28px_rgba(0,0,0,0.18)]">
          <Row id="alert-sound" title="Sonido" hint="Un tono corto cuando llega o se edita un pedido." on={prefs.sound} onClick={toggleSound} />
          {supported ? (
            <Row id="alert-notify" title="Notificaciones del navegador" hint="Un aviso del sistema cuando tienes otra pestaña o ventana al frente." on={prefs.notify && permission === 'granted'} onClick={toggleNotify} />
          ) : (
            <p className="m-0 text-xs text-[var(--muted)]">Este navegador no admite notificaciones.</p>
          )}
          {message && <p role="alert" className="m-0 text-xs font-bold text-[var(--danger)]">{message}</p>}
          <p className="m-0 border-t-2 border-[var(--border)] pt-2 text-xs text-[var(--muted)]">Los avisos funcionan mientras tengas abierto el panel de tu tienda en el navegador.</p>
        </div>
      )}
    </div>
  );
}
