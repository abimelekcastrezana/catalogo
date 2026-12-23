import Link from 'next/link';
import { MessageCircle, Store } from 'lucide-react';
import { thumbPath, uploadUrl } from '@/app/lib/images';

const money = (n) => Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2 });
const imageSrc = (path) => (path?.startsWith('/') ? uploadUrl(thumbPath(path)) : path);

// Vista previa de una tienda real (datos de directoryService.featuredStore): enseña cómo se ve una
// TiendaTap mejor que cualquier explicación. Es un enlace a esa tienda; el botón verde es dibujo.
export default function StorePreview({ store }) {
  const logo = imageSrc(store.logoUrl);

  return (
    <figure className="m-0 mx-auto w-full max-w-[340px]">
      <Link
        href={`/${store.slug}`}
        aria-label={`Ver la tienda ${store.name}`}
        className="group block rounded-[2rem] border-2 border-[var(--border-strong)] bg-[var(--card)] p-3 shadow-card transition-transform duration-200 ease-out hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <div className="flex items-center gap-3 px-1 pb-3 pt-1">
          {logo ? (
            <img src={logo} alt="" width={44} height={44} className="img-outline h-11 w-11 flex-shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--surface-strong)]">
              <Store className="h-5 w-5 text-[var(--muted)]" strokeWidth={1.5} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <p className="m-0 truncate font-extrabold leading-tight text-[var(--text)]">{store.name}</p>
            <p className="m-0 truncate text-xs text-[var(--muted)]">tiendatap.com/{store.slug}</p>
          </div>
        </div>

        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {store.products.map((p, i) => (
            // En celular, 2 productos: la vista previa no debe tapar el resto de la página.
            <li key={p.id} className={`min-w-0 ${i >= 2 ? 'hidden sm:block' : ''}`}>
              <img
                src={imageSrc(p.image)}
                alt=""
                width={150}
                height={150}
                className="img-outline aspect-square w-full rounded-2xl bg-[var(--surface-strong)] object-cover"
              />
              <p className="m-0 mt-1.5 truncate px-0.5 text-xs font-bold text-[var(--text)]">{p.name}</p>
              <p className="m-0 px-0.5 text-xs font-extrabold tabular-nums text-[var(--accent-text)]">${money(p.price)}</p>
            </li>
          ))}
        </ul>

        <div aria-hidden="true" className="mt-3 flex h-11 items-center justify-center gap-2 rounded-[20px] bg-[var(--whatsapp-fill)] text-sm font-bold text-white">
          <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2} />
          Enviar pedido por WhatsApp
        </div>
      </Link>
      <figcaption className="mt-3 text-center text-sm text-[var(--muted)]">
        Así se ve <span className="font-bold text-[var(--text)]">{store.name}</span>, una tienda real en TiendaTap.
      </figcaption>
    </figure>
  );
}
