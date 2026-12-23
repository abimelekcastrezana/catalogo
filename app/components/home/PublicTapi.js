'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { MessageCircle, X } from 'lucide-react';
import TapiAvatar from '@/app/components/tapi/TapiAvatar';
import { Button } from '@/app/components/ui/button';
import { OPEN_PUBLIC_TAPI_EVENT } from '@/app/lib/public-tapi';
import { useDraggableDock } from './useDraggableDock';

// Chat público de Tapi en la home. Siempre carga solo la bolita (como el Tapi del panel); la ventana
// se descarga al abrirla o al pasar el cursor por encima.
const loadPanel = () => import('./PublicTapiPanel');
const PublicTapiPanel = dynamic(loadPanel, { ssr: false, loading: () => null });

// La etiqueta "Habla con Tapi" se puede quitar con la X; queda quitada en esa visita y las siguientes.
const LABEL_KEY = 'tiendatap:public-tapi-label-off';

export default function PublicTapi({ whatsappPhone }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showLabel, setShowLabel] = useState(false);
  // Se puede arrastrar a cualquier parte de la pantalla (solo en la home).
  const dock = useDraggableDock('tiendatap:public-tapi-pos');

  useEffect(() => {
    try { setShowLabel(localStorage.getItem(LABEL_KEY) !== '1'); } catch { setShowLabel(true); }
    const onOpen = () => { setMounted(true); setOpen(true); };
    window.addEventListener(OPEN_PUBLIC_TAPI_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_PUBLIC_TAPI_EVENT, onOpen);
  }, []);

  const openChat = () => { setMounted(true); setOpen(true); };
  const hideLabel = () => {
    setShowLabel(false);
    try { localStorage.setItem(LABEL_KEY, '1'); } catch { /* privado */ }
  };

  return (
    <>
      {!open && (
        <div style={dock.style} {...dock.handlers} className="anim-pop-in fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 cursor-grab touch-none select-none active:cursor-grabbing print:hidden">
          {showLabel && (
            /* Globo de diálogo arriba a la izquierda de su cabecita, con la colita hacia él. */
            <span className={`absolute bottom-[64px] ${dock.onLeft ? 'left-[52px]' : 'right-[52px]'} flex items-center whitespace-nowrap rounded-full border-2 border-[var(--border-strong)] bg-[var(--card)] shadow-card`}>
              <span aria-hidden="true" className={`absolute -bottom-[7px] ${dock.onLeft ? 'left-4' : 'right-4'} size-3 rotate-45 border-b-2 border-r-2 border-[var(--border-strong)] bg-[var(--card)]`} />
              <button
                type="button"
                onClick={openChat}
                onPointerEnter={loadPanel}
                className="rounded-l-full py-1.5 pl-3 pr-1 text-sm font-extrabold text-[var(--text)] hover:text-[var(--accent-text)]"
              >
                Habla con Tapi
              </button>
              <button
                type="button"
                onClick={hideLabel}
                aria-label="Quitar el aviso de Tapi"
                className="hit mr-1 flex size-6 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-strong)] hover:text-[var(--text)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={openChat}
            onPointerEnter={loadPanel}
            onFocus={loadPanel}
            aria-label="Habla con Tapi, el asistente con IA de TiendaTap"
            className="group flex size-[72px] items-end justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--card)] shadow-[0_3px_0_var(--border-strong),var(--shadow)] transition-[translate,box-shadow] duration-100 ease-out hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-[0_0_0_var(--border-strong)]"
          >
            <TapiAvatar eager className="pointer-events-none -mb-0.5 size-[88px] max-w-none" />
          </button>
        </div>
      )}
      {mounted && <PublicTapiPanel open={open} onClose={() => setOpen(false)} whatsappPhone={whatsappPhone} />}
    </>
  );
}

// Botón de la portada que abre el mismo chat.
export function AskTapiButton() {
  return (
    <Button type="button" size="lg" variant="ghost" onClick={() => window.dispatchEvent(new Event(OPEN_PUBLIC_TAPI_EVENT))} onPointerEnter={loadPanel}>
      <MessageCircle aria-hidden="true" />
      Pregúntale a Tapi
    </Button>
  );
}
