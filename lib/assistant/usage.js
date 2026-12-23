import 'server-only';
import { QueryTypes } from 'sequelize';
import db from '@/db/index.js';
import { getPlan, TAPI_SETUP_DAYS, TAPI_SETUP_WEEKLY } from '@/app/lib/plans';
import { effectivePlan } from '@/lib/tools/plan';
import { localDate, addDays } from '@/lib/tools/format';

// Límite semanal de Tapi en el panel: cada respuesta de Tapi cuenta como un mensaje. La semana va de
// lunes a domingo, hora de México. El conteo vive en la base (no se pierde al desplegar).

// Lunes de la semana de `ymd` (YYYY-MM-DD).
export function weekStart(ymd = localDate()) {
  const dow = new Date(`${ymd}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return addDays(ymd, -((dow + 6) % 7));
}

export const weekResetsOn = (ymd = localDate()) => addDays(weekStart(ymd), 7);

// ¿Sigue en su periodo de armado (primeras 2 semanas desde que creó la tienda)?
export function inSetupPeriod(vendor, now = Date.now()) {
  const created = vendor.createdAt ? new Date(vendor.createdAt).getTime() : 0;
  return created > 0 && now - created < TAPI_SETUP_DAYS * 86_400_000;
}

export function weeklyLimit(vendor) {
  const planLimit = effectivePlan(vendor).plan.tapiWeekly ?? getPlan('free').tapiWeekly;
  return inSetupPeriod(vendor) ? Math.max(planLimit, TAPI_SETUP_WEEKLY) : planLimit;
}

// Suma un mensaje si todavía hay; atómico (dos pestañas a la vez no se pasan del límite).
// Devuelve { ok, used, limit, remaining }.
export async function consumeMessage(vendor) {
  const limit = weeklyLimit(vendor);
  const rows = await db.sequelize.query(
    `INSERT INTO assistant_usage ("vendorId", "weekStart", "messages", "updatedAt")
     VALUES (:vendorId, :week, 1, NOW())
     ON CONFLICT ("vendorId", "weekStart") DO UPDATE
       SET "messages" = assistant_usage."messages" + 1, "updatedAt" = NOW()
       WHERE assistant_usage."messages" < :limit
     RETURNING "messages"`,
    { replacements: { vendorId: vendor.id, week: weekStart(), limit }, type: QueryTypes.SELECT },
  );
  const used = rows[0]?.messages;
  if (used === undefined) return { ok: false, used: limit, limit, remaining: 0 };
  return { ok: true, used, limit, remaining: Math.max(0, limit - used) };
}

// Si Tapi no pudo responder (servidor caído), el mensaje no cuenta.
export async function refundMessage(vendor) {
  await db.sequelize.query(
    `UPDATE assistant_usage SET "messages" = GREATEST("messages" - 1, 0)
     WHERE "vendorId" = :vendorId AND "weekStart" = :week`,
    { replacements: { vendorId: vendor.id, week: weekStart() } },
  );
}

export async function usageThisWeek(vendor) {
  const limit = weeklyLimit(vendor);
  const [row] = await db.sequelize.query(
    'SELECT "messages" FROM assistant_usage WHERE "vendorId" = :vendorId AND "weekStart" = :week',
    { replacements: { vendorId: vendor.id, week: weekStart() }, type: QueryTypes.SELECT },
  );
  const used = row?.messages || 0;
  return { used, limit, remaining: Math.max(0, limit - used), resetsOn: weekResetsOn() };
}
