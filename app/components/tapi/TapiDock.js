"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import TapiAvatar from "./TapiAvatar";
import { OPEN_TAPI_EVENT, TAPI_ENABLED_EVENT } from "@/app/lib/editor-events";

// La ventana (chat, personalización) se descarga hasta que se abre: quien nunca toca a Tapi no
// paga nada. Lo único que carga siempre es esta bolita (un SVG).
const loadPanel = () => import("./TapiPanel");
const TapiPanel = dynamic(loadPanel, { ssr: false, loading: () => null });

async function saveSettings(body) {
  const res = await fetch("/api/assistant/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error("No se pudo guardar");
  return res.json();
}

// Bolita flotante de Tapi (abajo a la derecha) y su ventana. Solo en el panel del vendedor.
export default function TapiDock({ vendorId, storeName, hasLogo, hasSlogan, initialLook, initialEnabled, available }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [look, setLook] = useState(initialLook);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [greet, setGreet] = useState(0);

  const show = useCallback((withGreeting) => {
    setMounted(true);
    setOpen(true);
    if (withGreeting) setGreet((g) => g + 1);
  }, []);

  // Los primeros pasos (y Perfil) piden abrir a Tapi; si estaba apagado, se vuelve a prender.
  useEffect(() => {
    const onOpen = (event) => {
      if (!enabled) {
        setEnabled(true);
        saveSettings({ enabled: true }).catch(() => {});
      }
      show(Boolean(event.detail?.greet));
    };
    window.addEventListener(OPEN_TAPI_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TAPI_EVENT, onOpen);
  }, [enabled, show]);

  // Perfil prende o apaga a Tapi (ya guardado en el servidor).
  useEffect(() => {
    const onToggle = (event) => {
      const on = Boolean(event.detail?.enabled);
      setEnabled(on);
      if (!on) setOpen(false);
    };
    window.addEventListener(TAPI_ENABLED_EVENT, onToggle);
    return () => window.removeEventListener(TAPI_ENABLED_EVENT, onToggle);
  }, []);

  if (!available) return null;

  const hide = async () => {
    setOpen(false);
    setEnabled(false);
    try { await saveSettings({ enabled: false }); } catch { /* sigue oculto en esta visita */ }
  };

  const changeLook = async (next) => {
    const saved = await saveSettings({ look: next });
    setLook(saved.look);
    router.refresh(); // primeros pasos y Perfil muestran al mismo Tapi
    return saved.look;
  };

  return (
    <>
      {enabled && !open && (
        <button
          type="button"
          onClick={() => show(false)}
          onPointerEnter={loadPanel}
          onFocus={loadPanel}
          aria-label={`Abrir a ${look.name}, tu ayudante`}
          title={`Hablar con ${look.name}`}
          className="group anim-pop-in fixed z-40 bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 flex size-[72px] items-end justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--card)] shadow-[0_3px_0_var(--border-strong),var(--shadow)] transition-[translate,box-shadow] duration-100 ease-out hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-[0_0_0_var(--border-strong)] print:hidden"
        >
          {/* Tapi se asoma por arriba de la bolita */}
          <TapiAvatar color={look.color} outfit={look.outfit} motion="none" eager className="pointer-events-none -mb-0.5 size-[88px] max-w-none" />
        </button>
      )}
      {mounted && (
        <TapiPanel
          open={open}
          vendorId={vendorId}
          storeName={storeName}
          hasLogo={hasLogo}
          hasSlogan={hasSlogan}
          look={look}
          greet={greet}
          onClose={() => setOpen(false)}
          onHide={hide}
          onLookChange={changeLook}
        />
      )}
    </>
  );
}
