'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Bolita de Tapi que se arrastra a cualquier lugar de la pantalla. Guarda dónde la dejaste
// (distancia a la orilla derecha e inferior). Un toque sin arrastrar sigue siendo un clic normal.
const MARGIN = 8;
const THRESHOLD = 6; // px antes de considerar que es arrastre y no toque

const clamp = (v, min, max) => Math.min(Math.max(v, min), Math.max(min, max));

export function useDraggableDock(storageKey, size = 72) {
  const [pos, setPos] = useState(null); // { right, bottom } o null = lugar de siempre
  const drag = useRef(null);
  const moved = useRef(false);

  const fit = useCallback((p) => (p ? {
    right: clamp(p.right, MARGIN, window.innerWidth - size - MARGIN),
    bottom: clamp(p.bottom, MARGIN, window.innerHeight - size - MARGIN),
  } : null), [size]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      if (saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom)) setPos(fit(saved));
    } catch { /* privado o dañado */ }
    const onResize = () => setPos((p) => fit(p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [storageKey, fit]);

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      right: window.innerWidth - rect.right,
      bottom: window.innerHeight - rect.bottom,
      id: e.pointerId,
      el: e.currentTarget,
    };
    moved.current = false;
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!moved.current) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      moved.current = true;
      try { d.el.setPointerCapture(d.id); } catch { /* ya soltó */ }
    }
    setPos(fit({ right: d.right - dx, bottom: d.bottom - dy }));
  };

  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    if (moved.current) {
      setPos((p) => {
        try { if (p) localStorage.setItem(storageKey, JSON.stringify(p)); } catch { /* privado */ }
        return p;
      });
    }
  };

  // Al soltar después de arrastrar, el navegador manda un clic: ese no abre el chat.
  const onClickCapture = (e) => {
    if (moved.current) {
      e.preventDefault();
      e.stopPropagation();
      moved.current = false;
    }
  };

  // Del lado izquierdo de la pantalla, los avisos van a su derecha.
  const onLeft = pos ? pos.right + size / 2 > (typeof window === 'undefined' ? 0 : window.innerWidth / 2) : false;

  return {
    style: pos ? { right: pos.right, bottom: pos.bottom } : undefined,
    onLeft,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture },
  };
}
