// Convierte un nombre en una dirección válida de tienda: "Dulce Tentación" → "dulce-tentacion".
export function slugify(text, max = 50) {
  return String(text || '')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

export const SLUG_PATTERN = /^[A-Za-z0-9-]+$/;
