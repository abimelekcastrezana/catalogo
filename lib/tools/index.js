// Núcleo de herramientas para agentes, sin transporte ni autenticación: hoy lo usa el servidor MCP
// (con API keys) y podrá usarlo un agente interno llamando a executeTool con su propio contexto.
//
// Contexto: {
//   scope: 'vendor' | 'admin',
//   vendorId,                 // obligatorio con scope 'vendor'; la tienda NUNCA sale de los argumentos
//   actor: { type: 'api_key' | 'agent', ref, userId, label, apiKeyId? },
//   baseUrl,                  // para armar enlaces
// }
// Quien arma el contexto es responsable de haber autenticado al actor.
import { z } from 'zod';
import db from '@/db/index.js';
import { allowRequest } from '@/lib/rate-limit';
import { isUuid } from '@/app/lib/orders';
import { orderTools } from './orders';
import { storeTools } from './store';
import { productTools } from './products';
import { categoryTools } from './categories';
import { photoTools } from './photos';
import { adminTools } from './admin';
import { effectivePlan } from './plan';
import { ToolError, toToolError } from './errors';
import { audit } from './audit';
import { refreshStore } from './refresh';

export const RATE_LIMIT_PER_MINUTE = 60;

const TOOLS = [...orderTools, ...storeTools, ...productTools, ...categoryTools, ...photoTools, ...adminTools];
const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

const allowed = (ctx, tool) => !tool.adminOnly || ctx.scope === 'admin';
const storeScoped = (tool) => tool.storeScoped !== false;

function schemaFor(ctx, tool) {
  return z.strictObject({
    ...(ctx.scope === 'admin' && storeScoped(tool) && { store: z.string().min(1).max(100).describe('Slug o id de la tienda.') }),
    ...tool.input,
    ...(tool.creates && { requestId: z.string().min(1).max(100).optional().describe('Identificador único del intento: si se repite, devuelve lo ya creado en vez de duplicar.') }),
  });
}

export function listTools(ctx) {
  return TOOLS.filter((t) => allowed(ctx, t)).map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description || t.title,
    inputSchema: schemaFor(ctx, t),
    readOnly: !t.write,
  }));
}

async function resolveStore(ctx, args) {
  if (ctx.scope === 'vendor') {
    const store = ctx.vendorId ? await db.Vendor.findByPk(ctx.vendorId) : null;
    if (!store || !store.isActive) throw new ToolError('store_unavailable', 'La tienda no está disponible.');
    return store;
  }
  if (ctx.scope !== 'admin') throw new ToolError('forbidden', 'Sin permiso.');
  const store = await db.Vendor.findOne({ where: isUuid(args.store) ? { id: args.store } : { slug: args.store } });
  if (!store) throw new ToolError('not_found', 'Tienda no encontrada.');
  return store;
}

// Los cambios de una misma tienda van de uno en uno (los agentes lanzan llamadas en paralelo y
// podrían saltarse el límite del plan). En memoria: hay una sola instancia.
const queues = globalThis.__toolQueues || (globalThis.__toolQueues = new Map());
function serialize(key, task) {
  const run = (queues.get(key) || Promise.resolve()).then(task, task);
  const tail = run.catch(() => {});
  queues.set(key, tail);
  tail.then(() => { if (queues.get(key) === tail) queues.delete(key); });
  return run;
}

async function perform(ctx, tool, args) {
  const store = storeScoped(tool) ? await resolveStore(ctx, args) : null;
  const plans = store ? effectivePlan(store) : null;
  const env = { ctx, store, plan: plans?.plan, storedPlan: plans?.stored, planExpired: plans?.expired };
  // Los pedidos son de plan de pago para el vendedor; el admin los ve siempre.
  const assertPlan = () => {
    if (tool.needsOrders && ctx.scope === 'vendor' && !env.plan.orders) {
      throw new ToolError('plan_limit', `El plan ${env.plan.label} no incluye la gestión de pedidos.`);
    }
  };
  const { store: _store, requestId, ...input } = args;
  const vendorId = store?.id || null;

  if (!tool.write) {
    assertPlan();
    const result = await tool.run(env, input);
    return result.image ? result : { data: result };
  }

  return serialize(vendorId || tool.name, async () => {
    // El plan y los datos pudieron cambiar mientras esperaba su turno.
    if (store) {
      await store.reload();
      const fresh = effectivePlan(store);
      Object.assign(env, { plan: fresh.plan, storedPlan: fresh.stored, planExpired: fresh.expired });
    }

    if (requestId) {
      const previous = await db.ApiAudit.findOne({
        where: { actorRef: ctx.actor.ref, tool: tool.name, requestId, result: 'ok', ...(storeScoped(tool) && { vendorId }) },
      });
      if (previous) return { data: { ...(await tool.replay(env, previous.resourceId)), repeatedRequest: true } };
    }

    try {
      assertPlan();
      const result = await tool.run(env, input);
      const data = tool.creates ? result.data : result;
      const resourceId = tool.creates ? result.resourceId : null;
      await audit(ctx.actor, tool.name, vendorId || resourceId, 'ok', { requestId: requestId || null, resourceId });
      const slug = store?.slug || data?.store?.slug;
      if (slug) refreshStore(slug);
      return { data };
    } catch (error) {
      const { code } = toToolError(error);
      await audit(ctx.actor, tool.name, vendorId, code, { requestId: requestId || null });
      throw error;
    }
  });
}

// Revisa argumentos sin ejecutar (para que un asistente proponga solo cambios válidos).
// Devuelve null si están bien o el mensaje de error.
export function validateToolArgs(ctx, name, rawArgs = {}) {
  const tool = BY_NAME.get(name);
  if (!tool || !allowed(ctx, tool)) return 'Herramienta no disponible.';
  const parsed = schemaFor(ctx, tool).safeParse(rawArgs ?? {});
  if (parsed.success) return null;
  return parsed.error.issues.map((i) => `${i.path.join('.') || 'argumentos'}: ${i.message}`).join('; ');
}

export function isWriteTool(name) {
  return Boolean(BY_NAME.get(name)?.write);
}

// Devuelve { ok: true, data, image? } o { ok: false, error: { code, message } }.
export async function executeTool(ctx, name, rawArgs = {}) {
  try {
    const tool = BY_NAME.get(name);
    if (!tool || !allowed(ctx, tool)) throw new ToolError('not_found', 'Herramienta no disponible.');
    if (!allowRequest(`tools:${ctx.actor.ref}`, { limit: RATE_LIMIT_PER_MINUTE, windowMs: 60000 })) {
      throw new ToolError('rate_limited', `Máximo ${RATE_LIMIT_PER_MINUTE} llamadas por minuto. Espera un momento.`);
    }
    const parsed = schemaFor(ctx, tool).safeParse(rawArgs ?? {});
    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join('.') || 'argumentos'}: ${i.message}`).join('; ');
      throw new ToolError('invalid_arguments', message);
    }
    return { ok: true, ...(await perform(ctx, tool, parsed.data)) };
  } catch (error) {
    return { ok: false, error: toToolError(error) };
  }
}
