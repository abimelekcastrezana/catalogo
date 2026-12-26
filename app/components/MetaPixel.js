'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { META_PIXEL_ID, pixelHostAllowed, pixelPathAllowed, trackPixel } from '@/app/lib/meta-pixel';

// Lo mismo que el código base de Meta: deja fbq en cola hasta que llegue fbevents.js. Se instala antes
// del primer evento para que ninguno se pierda.
function installFbq() {
  if (window.fbq) return;
  const n = function fbq(...args) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  };
  window.fbq = n;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  n('init', META_PIXEL_ID);
}

// Carga el píxel de Meta la primera vez que se entra a una página de venta en tiendatap.com y manda
// PageView en cada página de venta (también al navegar sin recargar). Cualquier botón a WhatsApp
// (wa.me) cuenta como Contact. Reglas de dónde se activa en app/lib/meta-pixel.js.
export default function MetaPixel() {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const allowedPath = pixelPathAllowed(pathname);

  useEffect(() => {
    if (!allowedPath || !pixelHostAllowed(window.location.hostname)) return;
    installFbq();
    setEnabled(true);
  }, [allowedPath]);

  useEffect(() => {
    if (enabled && allowedPath) trackPixel('PageView');
  }, [enabled, allowedPath, pathname]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onClick = (event) => {
      if (!pixelPathAllowed(window.location.pathname)) return;
      if (event.target.closest?.('a[href*="wa.me/"]')) trackPixel('Contact');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled]);

  if (!enabled) return null;
  return <Script id="meta-pixel" src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" />;
}
