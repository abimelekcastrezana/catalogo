// Personalización de Tapi (el asistente). Es el Tapi 3D de los videos, pre-renderizado en
// public/tapi/<color>-<ropa>.webp (loop) y <color>-<ropa>-fijo.webp (cuadro fijo). Se generan con
// el kit ~/Documents/videos/tapi-web (node render.mjs). Los colores son de ilustración, no de
// interfaz: no van en los tokens de globals.css.
export const TAPI_COLORS = {
  naranja: { label: 'Naranja', fill: '#F7861C' },
  morado: { label: 'Morado', fill: '#8E5CF2' },
  rosa: { label: 'Rosa', fill: '#FF5FA2' },
  turquesa: { label: 'Turquesa', fill: '#25C2B5' },
};

export const TAPI_OUTFITS = {
  ninguna: 'Sin nada',
  mono: 'Moño',
  flor: 'Flor',
  gorro: 'Gorro navideño',
  banda: 'Banda',
  lentes: 'Lentes de sol',
};

export const TAPI_DEFAULT_NAME = 'Tapi';
export const TAPI_NAME_MAX = 20;

// Valores de la primera versión (SVG) que ya pudieron guardarse.
const OLD_OUTFITS = { ninguno: 'ninguna' };

// Siempre devuelve una apariencia válida (lo guardado pudo venir incompleto o de una versión vieja).
export function normalizeTapiLook(look) {
  const name = typeof look?.name === 'string' ? look.name.replace(/\s+/g, ' ').trim().slice(0, TAPI_NAME_MAX) : '';
  const raw = look?.outfit ?? look?.accessory;
  const outfit = OLD_OUTFITS[raw] || raw;
  return {
    name: name || TAPI_DEFAULT_NAME,
    color: TAPI_COLORS[look?.color] ? look.color : 'naranja',
    outfit: TAPI_OUTFITS[outfit] ? outfit : 'ninguna',
  };
}

export const tapiSrc = (color, outfit, animated = false) => `/tapi/${color}-${outfit}${animated ? '' : '-fijo'}.webp`;
