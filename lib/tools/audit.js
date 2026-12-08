import db from '@/db/index.js';

// Registro de cambios. Nunca guarda keys ni fotos; un fallo al registrar no rompe la acción.
export async function audit(actor, tool, vendorId, result, extra = {}) {
  try {
    await db.ApiAudit.create({ actorType: actor.type, actorRef: actor.ref, userId: actor.userId || null, tool, vendorId, result, ...extra });
  } catch (error) {
    console.error('No se pudo registrar la acción del agente:', error);
  }
}
