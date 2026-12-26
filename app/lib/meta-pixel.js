// Píxel de Meta: mide qué pasa después del clic en los anuncios (visitas, registro empezado y
// tiendas creadas). El ID es público (va en la página). Solo se activa en tiendatap.com, para que
// local y pruebas no ensucien los datos, y solo en las páginas de venta de TiendaTap: las tiendas de
// los vendedores las visitan sus clientes, y esas visitas no se miden.
export const META_PIXEL_ID = '1186545994233966';

const PIXEL_HOSTS = ['tiendatap.com', 'www.tiendatap.com'];
const PIXEL_PATHS = ['/', '/register', '/planes', '/software-a-medida'];

export function pixelHostAllowed(hostname) {
  return PIXEL_HOSTS.includes(hostname);
}

export function pixelPathAllowed(pathname) {
  return PIXEL_PATHS.includes(pathname);
}

const fbq = () => (typeof window !== 'undefined' && typeof window.fbq === 'function' ? window.fbq : null);

// Evento estándar de Meta (PageView, CompleteRegistration, Contact…).
export function trackPixel(event, params) {
  fbq()?.('track', event, params);
}

// Evento propio (p. ej. "EmpezoRegistro"); se usa para ver dónde se cae el registro.
export function trackPixelCustom(event, params) {
  fbq()?.('trackCustom', event, params);
}

// Para formularios: "empezó a llenar" una sola vez por formulario montado.
export function onceTracker(event, params) {
  let sent = false;
  return () => {
    if (sent) return;
    sent = true;
    trackPixelCustom(event, params);
  };
}
