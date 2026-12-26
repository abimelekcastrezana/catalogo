import Link from 'next/link';
import { ArrowRight, Camera, Check, ChevronDown, MessageCircle, MessageSquareText, Quote, ShieldCheck, X } from 'lucide-react';
import TapiAvatar from '@/app/components/tapi/TapiAvatar';
import { Button } from '@/app/components/ui/button';
import { PLANS, VIDEO_PACK } from '@/app/lib/plans';
import { HOME_FAQ } from '@/app/lib/home-faq';
import StorePreview from './StorePreview';

// Secciones fijas de la home (servidor): texto real para personas, buscadores y asistentes de IA.
// Todo lo que se dice aquí existe hoy (docs/PROJECT.md): sin "sin comisiones" ni pagos con tarjeta.

const { free, go } = PLANS;
const money = (n) => Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2 });

function SectionTitle({ id, title, text, center = false }) {
  return (
    <div className={`space-y-2 ${center ? 'mx-auto max-w-2xl text-center' : ''}`}>
      <h2 id={id} className="m-0 text-[1.75rem] font-extrabold leading-tight sm:text-4xl">{title}</h2>
      {text && <p className={`m-0 text-[var(--muted)] sm:text-lg ${center ? '' : 'max-w-2xl'}`}>{text}</p>}
    </div>
  );
}

/* ── La oportunidad: vender por mensajes vs. con tu tienda ── */
const BEFORE = [
  'Mandas fotos y precios uno por uno',
  'Contestas “¿precio?” todo el día',
  'Los pedidos llegan sueltos y alguno se pierde',
  'Tu catálogo vive en tus estados y se borra en 24 horas',
];
const AFTER = [
  'Un enlace con todo tu catálogo, siempre al día',
  'Tu cliente ve precios y elige solo',
  'El pedido te llega armado, con cantidades y total',
  'Tu tienda abierta las 24 horas, aunque estés ocupado',
];

export function Opportunity() {
  return (
    <section aria-labelledby="oportunidad" className="space-y-6">
      <SectionTitle
        id="oportunidad"
        center
        title="Tus clientes ya te escriben por WhatsApp. Dales tu tienda."
        text="Vender por mensajes funciona, pero te quita horas. Con tu tienda en línea el cliente elige solo y a ti te queda confirmar y cobrar."
      />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <h3 className="m-0 mb-3 text-base font-extrabold text-[var(--muted)]">Vendiendo solo por mensajes</h3>
          <ul className="m-0 list-none space-y-2.5 p-0">
            {BEFORE.map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-[var(--muted)]">
                <X className="mt-0.5 h-5 w-5 flex-shrink-0" strokeWidth={2.5} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-5 sm:p-6">
          <h3 className="m-0 mb-3 text-base font-extrabold text-[var(--accent-text)]">Con tu TiendaTap</h3>
          <ul className="m-0 list-none space-y-2.5 p-0">
            {AFTER.map((t) => (
              <li key={t} className="flex items-start gap-2.5 font-bold">
                <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ── Lo que Tapi hace por ti ── */
const TAPI_FEATURES = [
  { icon: MessageSquareText, title: 'Le escribes como a un amigo', text: '“Vendo tamales a 25 y atole a 20.” Tapi entiende y crea tus productos con su precio.' },
  { icon: Camera, title: 'Fotos desde tu celular', text: 'Te pide la foto de cada producto y la subes ahí mismo, sin pasos raros.' },
  { icon: Quote, title: 'Tu frase y tu giro', text: 'Te propone frases para tu tienda y su giro, para que tus clientes te encuentren.' },
  { icon: ShieldCheck, title: 'Tú tienes la última palabra', text: 'Tapi te muestra cada cambio y solo lo hace cuando le dices que sí.' },
];

export function TapiFeatures() {
  return (
    <section aria-labelledby="tapi" className="relative overflow-hidden rounded-[2rem] border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-5 sm:p-10">
      <div className="grid items-center gap-8 lg:grid-cols-[auto_1fr] lg:gap-12">
        <TapiAvatar motion="breathe" className="mx-auto h-40 w-40 sm:h-52 sm:w-52 lg:h-64 lg:w-64" />
        <div className="space-y-6">
          <SectionTitle
            id="tapi"
            title="Tapi hace la parte difícil por ti"
            text="Tapi es el asistente con inteligencia artificial de TiendaTap. No necesitas saber de páginas web: le platicas y tu tienda va quedando."
          />
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
            {TAPI_FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3 rounded-2xl bg-[var(--card)] p-4">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="m-0 text-base font-extrabold">{title}</h3>
                  <p className="m-0 mt-0.5 text-sm text-[var(--muted)]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button asChild size="lg">
              <Link href="/register">Armar mi tienda con Tapi</Link>
            </Button>
            <p className="m-0 text-sm font-bold text-[var(--muted)]">Incluido en todos los planes, también en el gratis.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Así te llegan los pedidos: la tienda real y el mensaje que recibe el negocio ── */
// Mismo formato que arma el carrito (CartDrawer.buildWhatsAppUrl). Cliente y número son de ejemplo.
const EXAMPLE_ITEMS = [{ name: 'Pastel de chocolate', price: 350 }, { name: 'Galletas', price: 80 }];

function OrderMessage({ items }) {
  const lines = items.slice(0, 2).map((p, i) => ({ name: p.name, qty: i === 0 ? 1 : 2, total: p.price * (i === 0 ? 1 : 2) }));
  const total = lines.reduce((sum, l) => sum + l.total, 0);

  return (
    <figure className="m-0 mx-auto w-full max-w-[340px]">
      <div className="rounded-3xl border-2 border-[var(--border)] bg-[var(--card)] p-4 shadow-card">
        <p className="m-0 mb-3 flex items-center gap-2 text-sm font-extrabold">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--whatsapp)]">
            <MessageCircle className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
          Te llega a tu WhatsApp
        </p>
        <div className="rounded-2xl rounded-tl-md bg-[var(--success-soft)] p-3.5 text-sm leading-relaxed text-[var(--text)]">
          <p className="m-0">Hola, me interesa hacer un pedido #27 — Ana:</p>
          <ul className="m-0 my-2 list-none p-0">
            {lines.map((l) => (
              <li key={l.name} className="tabular-nums">• {l.name} x{l.qty} — ${money(l.total)}</li>
            ))}
          </ul>
          <p className="m-0 font-extrabold tabular-nums">Total: ${money(total)}</p>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-sm text-[var(--muted)]">Tú confirmas y cobras como siempre lo haces.</figcaption>
    </figure>
  );
}

export function OrdersShowcase({ featured }) {
  const items = featured?.products?.length >= 2 ? featured.products : EXAMPLE_ITEMS;

  return (
    <section id="como-te-llegan" aria-labelledby="pedidos" className="scroll-mt-20 space-y-8">
      <SectionTitle
        id="pedidos"
        center
        title="Tu cliente elige, a ti te llega el pedido listo"
        text="Abre tu enlace, ve tus productos con foto y precio, arma su carrito y te lo manda. Sin llamadas ni idas y vueltas."
      />
      <div className="flex flex-col items-center justify-center gap-6 md:flex-row md:items-center md:gap-10">
        {featured && <StorePreview store={featured} />}
        {featured && (
          <ArrowRight className="h-8 w-8 flex-shrink-0 rotate-90 text-[var(--accent-text)] md:rotate-0" strokeWidth={2.5} aria-hidden="true" />
        )}
        <OrderMessage items={items} />
      </div>
    </section>
  );
}

/* ── Cómo empiezas ── */
const STEPS = [
  { title: 'Crea tu tienda', text: 'Regístrate con tu correo y elige el enlace de tu negocio. Toma un par de minutos.' },
  { title: 'Platícale a Tapi', text: 'Dile qué vendes y a qué precio, y arma tus productos por ti. O súbelos tú con foto y precio.' },
  { title: 'Comparte y vende', text: 'Pon tu enlace en tus estados, redes o un QR. Los pedidos te llegan armados a tu WhatsApp.' },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="como-funciona" className="space-y-5">
      <SectionTitle id="como-funciona" title="Empiezas a vender hoy mismo" />
      <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4 rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] p-5">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-lg font-extrabold tabular-nums text-[var(--accent-fg)]" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3 className="m-0 text-base font-extrabold">{s.title}</h3>
              <p className="m-0 mt-1 text-sm text-[var(--muted)]">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ── Planes ── */
export function PlansStrip() {
  const cards = [
    {
      name: `Plan ${free.label}`, price: '$0', unit: 'para siempre', summary: 'Para empezar a vender hoy.',
      features: [`Hasta ${free.maxProducts} productos con foto`, `Tapi con IA para armar tu tienda; luego ${free.tapiWeekly} mensajes por semana`, 'Tu enlace, QR y pedidos a tu WhatsApp'],
    },
    {
      name: `Plan ${go.label}`, price: `$${go.priceMxn}`, unit: 'al mes', summary: 'Todo tu catálogo y tus pedidos en orden.', highlight: true,
      features: ['Productos y categorías sin límite', 'Variantes, mayoreo y descuentos', 'Tablero de pedidos', `Tapi con IA: ${go.tapiWeekly} mensajes por semana`],
    },
    {
      name: 'Video de tu tienda', price: `$${VIDEO_PACK.priceMxn}`, unit: 'un solo pago', summary: 'Para que te conozcan en redes.',
      features: [
        `${VIDEO_PACK.videos === 1 ? 'Un video vertical' : `${VIDEO_PACK.videos} videos verticales`} con tus productos y precios reales`,
        'Listo para estados, Reels y TikTok',
        `${VIDEO_PACK.goMonths === 1 ? '1 mes' : `${VIDEO_PACK.goMonths} meses`} de Plan ${go.label} de regalo`,
      ],
    },
  ];

  return (
    <section aria-labelledby="precios" className="space-y-5">
      <SectionTitle id="precios" title="Empieza gratis, crece cuando quieras" text="Sin plazos forzosos. Cambias de plan cuando tu negocio lo pida." />
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-3">
        {cards.map((c) => (
          <li
            key={c.name}
            className={`flex flex-col gap-3 rounded-3xl border-2 p-5 ${c.highlight ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--surface)]'}`}
          >
            <div>
              <h3 className="m-0 text-base font-extrabold">{c.name}</h3>
              <p className="m-0 mt-1 text-sm text-[var(--muted)]">{c.summary}</p>
            </div>
            <p className="m-0">
              <span className="text-3xl font-extrabold tabular-nums">{c.price}</span>{' '}
              <span className="text-sm font-bold text-[var(--muted)]">MXN {c.unit}</span>
            </p>
            <ul className="m-0 list-none space-y-1.5 p-0 text-sm">
              {c.features.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                  {f}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="lg">
          <Link href="/register">Crear mi tienda gratis</Link>
        </Button>
        <Button asChild size="lg" variant="ghost">
          <Link href="/planes">Ver planes completos</Link>
        </Button>
      </div>
    </section>
  );
}

/* ── Preguntas frecuentes ── */
export function HomeFaq() {
  return (
    <section aria-labelledby="preguntas" className="space-y-5">
      <SectionTitle id="preguntas" title="Preguntas frecuentes" />
      <div className="divide-y-2 divide-[var(--border)] rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)]">
        {HOME_FAQ.map((f) => (
          <details key={f.q} className="group px-5">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-extrabold [&::-webkit-details-marker]:hidden">
              <h3 className="m-0 text-base font-extrabold">{f.q}</h3>
              <ChevronDown className="h-5 w-5 flex-shrink-0 text-[var(--muted)] transition-transform duration-200 ease-out group-open:rotate-180" strokeWidth={2} aria-hidden="true" />
            </summary>
            <p className="m-0 pb-4 text-[var(--muted)]">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ── Cierre ── */
export function FinalCta({ whatsappPhone }) {
  const ctaHref = whatsappPhone
    ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent('Hola, quiero crear mi tienda en TiendaTap')}`
    : null;

  return (
    <section aria-labelledby="empieza" className="space-y-4 rounded-[2rem] border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-6 text-center sm:p-10">
      <TapiAvatar motion="breathe" className="mx-auto h-28 w-28 sm:h-32 sm:w-32" />
      <h2 id="empieza" className="m-0 text-[1.75rem] font-extrabold leading-tight sm:text-4xl">Tapi ya está listo para armar tu tienda</h2>
      <p className="m-0 mx-auto max-w-xl text-[var(--muted)] sm:text-lg">
        Créala gratis hoy y comparte tu enlace esta misma tarde. Si tienes dudas, escríbenos.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild size="lg">
          <Link href="/register">Crear mi tienda gratis</Link>
        </Button>
        {ctaHref && (
          <Button asChild size="lg" variant="ghost">
            <a href={ctaHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" /> Hablar con nosotros
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}
