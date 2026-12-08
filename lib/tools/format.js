import { uploadUrl } from '@/app/lib/images';

// La moneda se muestra solo como "$" (sin código de moneda).
export function money(value) {
  if (value === null || value === undefined) return null;
  return `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const TIME_ZONE = 'America/Mexico_City';
const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

// "2026-12-07 14:03" en hora de México.
export const localTime = (date) => (date ? formatter.format(new Date(date)) : null);
export const localDate = (date = new Date()) => localTime(date).slice(0, 10);

// Inicio del día en México. La zona centro no usa horario de verano desde 2022: UTC-6 fijo.
export const startOfDay = (ymd) => new Date(`${ymd}T00:00:00-06:00`);
export const addDays = (ymd, days) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

export const publicUrl = (ctx, storedPath) => (storedPath ? `${ctx.baseUrl}${uploadUrl(storedPath)}` : null);
