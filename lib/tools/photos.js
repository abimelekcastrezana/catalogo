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
    title: 'Subir una foto o el logo desde un archivo',
    description: 'Úsalo cuando la foto o el logo no estén en internet. Si tienes el archivo y puedes hacer peticiones HTTP, súbelo tú con los datos de directUpload (POST multipart, archivo en el campo indicado, sin Authorization). Si no puedes, comparte url con la persona para que la suba desde su celular. Sirve una sola vez.',
    write: true,
    input: { target: z.enum(['product', 'variant', 'logo']), productId: z.uuid().optional(), variantId: z.uuid().optional(), position },
    async run({ ctx, store, plan }, args) {
      await preparePhoto(store, plan, args);
      return createUploadLink(ctx, store, args);
    },
  },
];
