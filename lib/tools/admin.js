import crypto from 'crypto';
import { Op } from 'sequelize';
import { z } from 'zod';
import db from '@/db/index.js';
import { createStore } from '@/lib/services/vendorService';
import { PLAN_KEYS, getPlan, isValidDateOnly, resolvePlanExpiry } from '@/app/lib/plans';
import { isCountryCode } from '@/app/lib/countries';
import { BUSINESS_TYPE_KEYS } from '@/app/lib/business-types';
import { effectivePlan } from './plan';
import { ToolError } from './errors';
import { localDate } from './format';

const plan = z.enum(PLAN_KEYS);
const expiry = z.string().refine(isValidDateOnly, 'Fecha inválida (AAAA-MM-DD).');
const text = (max) => z.string().trim().max(max);

function summary(ctx, vendor) {
  return {
    storeId: vendor.id,
    slug: vendor.slug,
    name: vendor.name,
    url: `${ctx.baseUrl}/${vendor.slug}`,
    plan: getPlan(vendor.plan).label,
    planExpiresAt: vendor.planExpiresAt,
    planExpired: effectivePlan(vendor).expired,
    isActive: vendor.isActive,
    isOnline: vendor.isOnline,
    businessType: vendor.businessType,
  };
}

export const adminTools = [
  {
    name: 'list_stores',
    title: 'Lista de tiendas',
    adminOnly: true,
    storeScoped: false,
    input: { search: text(100).optional(), page: z.number().int().min(1).max(10000).optional() },
    async run({ ctx }, args) {
      const page = args.page || 1;
      const like = args.search && `%${args.search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const { rows, count } = await db.Vendor.findAndCountAll({
        where: like ? { [Op.or]: [{ name: { [Op.iLike]: like } }, { slug: { [Op.iLike]: like } }] } : {},
        order: [['createdAt', 'DESC']],
        limit: 50,
        offset: (page - 1) * 50,
      });
      return { stores: rows.map((v) => summary(ctx, v)), matching: count, page, hasMore: page * 50 < count };
    },
  },
  {
    name: 'create_store',
    title: 'Crear tienda',
    description: 'Crea la tienda y su cuenta de vendedor. La contraseña la define después el admin en el panel.',
    adminOnly: true,
    storeScoped: false,
    write: true,
    creates: true,
    input: {
      name: text(255).min(1),
      slug: z.string().regex(/^[A-Za-z0-9-]+$/, 'Solo letras, números y guiones.').max(100),
      whatsappPhone: z.string().trim().regex(/^\+?[0-9 ()-]{7,30}$/, 'Teléfono inválido.'),
      email: z.email().max(255),
      country: z.string().refine(isCountryCode, 'País inválido.').optional(),
      slogan: text(255).optional(),
      businessType: z.enum(BUSINESS_TYPE_KEYS).optional().describe('Giro del negocio (ver update_store).'),
      plan: plan.optional(),
      planExpiresAt: expiry.optional(),
    },
    async run({ ctx }, args) {
      // Nadie ve esta contraseña.
      const { vendor } = await createStore({ ...args, password: crypto.randomBytes(32).toString('base64url') }, { source: 'agent' });
      return { data: { store: summary(ctx, vendor) }, resourceId: vendor.id };
    },
    async replay({ ctx }, id) {
      const vendor = await db.Vendor.findByPk(id);
      if (!vendor) throw new ToolError('not_found', 'Tienda no encontrada.');
      return { store: summary(ctx, vendor) };
    },
  },
  {
    name: 'set_store_plan',
    title: 'Cambiar el plan de una tienda',
    description: 'Free no vence. Go es mensual; Max (anual) ya no se vende, solo lo conservan tiendas anteriores. Sin fecha se conserva la vigente del mismo plan o se pone un periodo desde hoy.',
    adminOnly: true,
    write: true,
    input: { plan, planExpiresAt: expiry.optional() },
    async run({ ctx, store }, args) {
      const current = args.plan === store.plan && store.planExpiresAt >= localDate() ? store.planExpiresAt : null;
      await store.update({ plan: args.plan, planExpiresAt: resolvePlanExpiry(args.plan, args.planExpiresAt, current) });
      return { store: summary(ctx, store) };
    },
  },
];
