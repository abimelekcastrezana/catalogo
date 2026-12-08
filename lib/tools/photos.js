import { z } from 'zod';
import { fetchImage } from './remoteImage';
import { preparePhoto } from './photoTargets';
import { createUploadLink } from './uploadLinks';
import { productOutput } from './products';
import { publicUrl } from './format';

const url = z.string().max(2000).describe('Enlace HTTPS público a la imagen (JPG, PNG, WebP o AVIF).');
const position = z.union([z.literal(1), z.literal(2)]).optional().describe('1 o 2: reemplaza esa foto. Sin indicar, agrega una.');

async function setPhoto(env, target, sourceUrl) {
  const prepared = await preparePhoto(env.store, env.plan, target);
  const stored = await prepared.save(await fetchImage(sourceUrl));
  const result = target.target === 'logo'
    ? { logoUrl: publicUrl(env.ctx, stored.path) }
    : await productOutput(env, target.productId);
  return { ...result, ...(stored.warning && { warning: stored.warning }) };
}

export const photoTools = [
  {
    name: 'set_product_photo',
    title: 'Poner foto a un producto',
    description: 'Máximo 2 fotos por producto.',
    write: true,
    input: { productId: z.uuid(), url, position },
    run: (env, args) => setPhoto(env, { target: 'product', productId: args.productId, position: args.position }, args.url),
  },
  {
    name: 'set_variant_photo',
    title: 'Poner foto a una variante',
    write: true,
    input: { productId: z.uuid(), variantId: z.uuid(), url },
    run: (env, args) => setPhoto(env, { target: 'variant', productId: args.productId, variantId: args.variantId }, args.url),
  },
  {
    name: 'set_logo',
    title: 'Cambiar el logo',
    write: true,
    input: { url },
    run: (env, args) => setPhoto(env, { target: 'logo' }, args.url),
  },
  {
    name: 'get_photo_upload_link',
    title: 'Link para subir una foto',
    description: 'Enlace temporal de un solo uso para que la persona suba la foto desde su celular. Úsalo cuando la foto no esté en internet.',
    write: true,
    input: { target: z.enum(['product', 'variant', 'logo']), productId: z.uuid().optional(), variantId: z.uuid().optional(), position },
    async run({ ctx, store, plan }, args) {
      await preparePhoto(store, plan, args);
      return createUploadLink(ctx, store, args);
    },
  },
];
