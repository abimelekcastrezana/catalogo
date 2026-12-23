import QRCode from 'qrcode';
import { z } from 'zod';
import db from '@/db/index.js';
import { updateStoreConfig } from '@/lib/services/vendorService';
import { isCountryCode } from '@/app/lib/countries';
import { BUSINESS_TYPES, BUSINESS_TYPE_KEYS } from '@/app/lib/business-types';
import { MX_STATES, MX_MUNICIPALITIES } from '@/app/lib/mx-regions';
import { ToolError } from './errors';
import { publicUrl } from './format';

const plainText = (v) => v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const match = (options, value) => options.find((o) => plainText(o) === plainText(value));

// En México el panel usa listas cerradas: un valor fuera de ellas no se vería y se perdería al guardar.
function mexicanRegion({ state, city }) {
  if (!state) {
    if (city) throw new ToolError('invalid_arguments', 'Indica también el estado.');
    return { state: null, city: null };
  }
  const knownState = match(MX_STATES, state);
  if (!knownState) throw new ToolError('invalid_arguments', `Estado no reconocido. Opciones: ${MX_STATES.join(', ')}.`);
  if (!city) return { state: knownState, city: null };
  const knownCity = match(MX_MUNICIPALITIES[knownState] || [], city);
  if (!knownCity) throw new ToolError('invalid_arguments', `Municipio no reconocido en ${knownState}.`);
  return { state: knownState, city: knownCity };
}

export async function storeOutput({ ctx, store, plan, storedPlan, planExpired }) {
  await store.reload();
  const [products, categories] = await Promise.all([
    db.Product.count({ where: { vendorId: store.id } }),
    db.Category.count({ where: { vendorId: store.id } }),
  ]);
  return {
    storeId: store.id,
    name: store.name,
    slug: store.slug,
    url: `${ctx.baseUrl}/${store.slug}`,
    logoUrl: store.logoUrl?.startsWith('/uploads') ? publicUrl(ctx, store.logoUrl) : store.logoUrl,
    slogan: store.slogan,
    businessType: store.businessType,
    whatsappPhone: store.whatsappPhone,
    country: store.country,
    state: store.state,
    city: store.city,
    isOnline: store.isOnline,
    isActive: store.isActive,
    plan: { name: storedPlan.label, expiresAt: store.planExpiresAt, expired: planExpired, limitsApplied: plan.label },
    limits: {
      products: plan.maxProducts,
      categories: plan.maxCategories,
      descriptionLength: plan.maxDescriptionLength,
      skuCategoriesVariantsWholesaleDiscounts: plan.fullProductFeatures,
      photosPerProduct: 2,
      orderManagement: plan.orders,
    },
    usage: { products, categories },
  };
}

const text = (max) => z.string().trim().max(max);

export const storeTools = [
  { name: 'get_store', title: 'Datos de la tienda', description: 'Datos, plan, límites y cuánto lleva usado. Un límite null significa sin límite.', input: {}, run: (env) => storeOutput(env) },
  {
    name: 'update_store',
    title: 'Editar datos de la tienda',
    description: 'Edición parcial. isOnline false deja de recibir pedidos. El slug (dirección de la tienda), correo y contraseña no se cambian aquí.',
    write: true,
    input: {
      name: text(255).min(1).optional(),
      slogan: text(255).nullable().optional(),
      businessType: z.enum(BUSINESS_TYPE_KEYS).nullable().optional()
        .describe(`Giro del negocio para el directorio de tiendatap.com: ${BUSINESS_TYPES.map((t) => `${t.key} (${t.description})`).join('; ')}.`),
      whatsappPhone: z.string().trim().regex(/^\+?[0-9 ()-]{7,30}$/, 'Teléfono inválido.').optional().describe('Con lada, p. ej. +525512345678.'),
      country: z.string().refine(isCountryCode, 'País inválido.').optional().describe('Código ISO de 2 letras, p. ej. MX.'),
      state: text(100).nullable().optional(),
      city: text(100).nullable().optional(),
      isOnline: z.boolean().optional(),
    },
    async run(env, args) {
      const { store } = env;
      // Como en el panel: al cambiar de país la región anterior deja de aplicar.
      const moved = args.country && args.country !== store.country;
      const current = {
        name: store.name, slug: store.slug, whatsappPhone: store.whatsappPhone, slogan: store.slogan,
        country: store.country, state: moved ? null : store.state, city: moved ? null : store.city,
      };
      const next = { ...current, ...args };
      // Cambiar de estado deja sin efecto el municipio anterior.
      if (args.state !== undefined && args.state !== store.state && args.city === undefined) next.city = null;
      if (next.country === 'MX' && (args.state !== undefined || args.city !== undefined)) Object.assign(next, mexicanRegion(next));
      await updateStoreConfig(store.id, next);
      return storeOutput(env);
    },
  },
  {
    name: 'get_store_qr',
    title: 'Código QR de la tienda',
    description: 'Imagen PNG del código QR que abre la tienda, y su enlace.',
    input: {},
    async run({ ctx, store }) {
      const url = `${ctx.baseUrl}/${store.slug}`;
      const png = await QRCode.toBuffer(url, { width: 800, margin: 2 });
      return { data: { url }, image: { mimeType: 'image/png', data: png.toString('base64') } };
    },
  },
];
