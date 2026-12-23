import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { PLANS } from '@/app/lib/plans';
import TapiDemo from './TapiDemo';
import { AskTapiButton } from './PublicTapi';

// Portada para quien tiene un negocio (los compradores entran directo al enlace de cada tienda).
// Lo que más llama la atención es Tapi: a la derecha, un celular con una plática que se arma sola.
export default function HomeHero({ storeCount }) {
  const points = [
    `Gratis hasta ${PLANS.free.maxProducts} productos, sin tarjeta`,
    'Tus clientes no descargan nada',
    ...(storeCount > 0 ? [`${storeCount} negocios ya venden con TiendaTap`] : []),
  ];

  return (
    <section aria-labelledby="home-title" className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr] md:gap-12">
      <div className="space-y-5">
        <p className="m-0 inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent-text)]">
          <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Con inteligencia artificial
        </p>
        <h1 id="home-title" className="m-0 text-[2.15rem] font-extrabold leading-[1.08] sm:text-5xl lg:text-[3.5rem]">
          Tu tienda en línea, armada con IA en minutos
        </h1>
        <p className="m-0 max-w-xl text-base text-[var(--muted)] sm:text-lg">
          Platícale a Tapi, tu asistente con inteligencia artificial, qué vendes y a qué precio: arma tus
          productos por ti. Comparte tu enlace y los pedidos te llegan directo a tu WhatsApp.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg">
            <Link href="/register">Crear mi tienda gratis</Link>
          </Button>
          <AskTapiButton />
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm font-bold text-[var(--muted)] sm:flex-row sm:flex-wrap sm:gap-x-5">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <Check className="h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
              <span className="tabular-nums">{p}</span>
            </li>
          ))}
        </ul>
      </div>

      <TapiDemo />
    </section>
  );
}
