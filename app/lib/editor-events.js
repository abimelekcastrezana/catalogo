// Eventos del navegador entre piezas del panel que no comparten estado (sin librerías).
export const NEW_PRODUCT_EVENT = 'tiendatap:new-product';
export const OPEN_TAPI_EVENT = 'tiendatap:open-tapi';
export const OPEN_QR_EVENT = 'tiendatap:open-qr';
export const TAPI_ENABLED_EVENT = 'tiendatap:tapi-enabled';

export function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}
