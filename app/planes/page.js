import Link from 'next/link';
import { Check, Minus, MessageCircle } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { PLANS, VIDEO_PACK, VIDEO_PACK_SUMMARY, TAPI_SETUP_WEEKLY } from '@/app/lib/plans';
import JsonLd from '@/app/components/JsonLd';
import { SITE_URL, SITE_NAME } from '@/app/lib/site';

// CONTACT_WHATSAPP se lee en cada request (en build no está disponible).
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Planes y precios: tienda en línea gratis o Plan Go por $79 al mes',
  description:
    'Planes de TiendaTap para tu catálogo en línea: Free gratis (10 productos) y Go por $79 MXN al mes (sin límites y con tablero de pedidos). Video de tu tienda por $299 en un solo pago.',
  alternates: { canonical: '/planes' },
};

const { free, go } = PLANS;

// Lo que incluye cada plan. Los números salen de app/lib/plans.js para no desincronizarse.
const PLAN_CARDS = [
  {
    plan: free,
    summary: 'Para empezar a vender con lo básico.',
    features: [
      { text: `Hasta ${free.maxProducts} productos`, included: true },
      { text: `2 fotos, nombre, descripción corta (${free.maxDescriptionLength} caracteres) y precio`, included: true },
      { text: 'Tu enlace, código QR y pedidos directo a tu WhatsApp', included: true },
      { text: `Tapi, tu asistente con IA: ${free.tapiWeekly} mensajes por semana (${TAPI_SETUP_WEEKLY} en tus primeras 2 semanas, para armar tu tienda)`, included: true },
      { text: 'Categorías, variantes, mayoreo y etiquetas', included: false },
      { text: 'Tablero de pedidos', included: false },
    ],
  },
  {
    plan: go,
    summary: 'Todo tu catálogo y tus pedidos en orden.',
    features: [
      { text: 'Productos y categorías sin límite', included: true },
      { text: 'Variantes, precio de mayoreo, etiquetas y descuentos', included: true },
      { text: 'Tu enlace, código QR y pedidos directo a tu WhatsApp', included: true },
      { text: 'Tablero de pedidos: estado, historial y búsqueda', included: true },
      { text: `Tapi, tu asistente con IA: ${go.tapiWeekly} mensajes por semana`, included: true },
    ],
  },
];

const FAQ = [
  {
    q: `¿Cómo activo el Plan ${go.label}?`,
    a: 'Crea tu tienda (arranca en Free) y escríbenos por WhatsApp. Pagas por transferencia y activamos tu plan en cuanto quede.',
  },
  {
    q: '¿Cada cuánto se paga?',
    a: 'Cada mes. En tu panel ves la fecha de vencimiento.',
  },
  {
    q: '¿Cómo funciona el video de mi tienda?',
    a: `Armas tu tienda gratis con Tapi y nos escribes por WhatsApp con tu enlace. Por $${VIDEO_PACK.priceMxn} MXN, un solo pago, te hacemos ${VIDEO_PACK_SUMMARY}. Es opcional.`,
  },
  {
    q: '¿Qué pasa si dejo el Plan Go?',
    a: 'No se borra nada. Tu tienda muestra lo que entra en Free y el resto queda guardado; si vuelves, reaparece.',
  },
];

const money = (n) => n.toLocaleString('es-MX');

const STRUCTURED_DATA = [
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url: SITE_URL,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description: 'Plataforma para crear el catálogo en línea de tu negocio y recibir pedidos por WhatsApp.',
    offers: PLAN_CARDS.map(({ plan, summary, features }) => ({
      '@type': 'Offer',
      name: `Plan ${plan.label}`,
      price: plan.priceMxn,
      ...(plan.billingMonths && {
        priceSpecification: { '@type': 'UnitPriceSpecification', price: plan.priceMxn, priceCurrency: 'MXN', unitCode: 'MON' },
      }),
      priceCurrency: 'MXN',
      description: `${summary} ${features.filter((f) => f.included).map((f) => f.text).join('. ')}.`,
      url: `${SITE_URL}/planes`,
    })),
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  },
];

export default function PlanesPage() {
  const whatsappPhone = (process.env.CONTACT_WHATSAPP || '').replace(/[^0-9+]/g, '').replace(/^\+/, '');
  const whatsappHref = (text) =>
    whatsappPhone ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(text)}` : null;

  return (
    <main className="mx-auto max-w-[1200px] space-y-10 px-4 py-6 sm:px-6 sm:py-10">
      <JsonLd data={STRUCTURED_DATA} />
      <section className="mx-auto max-w-2xl space-y-2 text-center">
        <h1 className="m-0 text-3xl font-extrabold leading-tight sm:text-5xl">Planes de catálogo</h1>
        <p className="m-0 text-[var(--muted)] sm:text-lg">
          Precios en pesos mexicanos. Empieza gratis o maneja tus pedidos con Plan Go.
        </p>
      </section>

      <section aria-label="Planes" className="mx-auto grid max-w-3xl gap-4 md:grid-cols-2">
        {PLAN_CARDS.map(({ plan, summary, features }) => {
          const ctaHref = plan.priceMxn === 0
            ? '/register'
            : whatsappHref(`Hola, quiero el plan ${plan.label} de TiendaTap`) || '/register';
          const external = ctaHref.startsWith('http');
          return (
            <article
              key={plan.key}
              className="flex flex-col gap-5 rounded-3xl border-2 border-[var(--border)] bg-[var(--card)] p-6"
            >
              <div className="space-y-1">
                <h3 className="m-0 text-sm font-extrabold uppercase tracking-wide text-[var(--accent-text)]">
                  Plan {plan.label}
                </h3>
                <p className="m-0 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold tabular-nums">
                    {plan.priceMxn === 0 ? 'Gratis' : `$${money(plan.priceMxn)}`}
                  </span>
                  {plan.priceMxn > 0 && <span className="text-sm font-bold text-[var(--muted)]">MXN / mes</span>}
                </p>
                <p className="m-0 text-sm text-[var(--muted)]">{summary}</p>
              </div>

              <ul className="m-0 flex-1 list-none space-y-2.5 p-0">
                {features.map((f) => (
                  <li
                    key={f.text}
                    className={`flex items-start gap-2.5 text-sm ${f.included ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}
                  >
                    {f.included ? (
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                    ) : (
                      <Minus className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={2.5} aria-hidden="true" />
                    )}
                    <span>
                      {!f.included && <span className="sr-only">No incluye: </span>}
                      {f.text}
                    </span>
                  </li>
                ))}
              </ul>

              <Button asChild size="lg" variant={plan.priceMxn === 0 ? 'outline' : 'default'} className="w-full">
                {external ? (
                  <a href={ctaHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" /> Quiero el plan {plan.label}
                  </a>
                ) : (
                  <Link href={ctaHref}>
                    {plan.priceMxn === 0 ? 'Crear mi tienda gratis' : `Quiero el plan ${plan.label}`}
                  </Link>
                )}
              </Button>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="setup-title" className="mx-auto flex max-w-3xl flex-col items-start gap-4 rounded-3xl border-2 border-[var(--border)] bg-[var(--card)] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 id="setup-title" className="m-0 text-lg font-extrabold">Video de tu tienda</h2>
          <p className="m-0 text-sm text-[var(--muted)]">
            Ya que tengas tu tienda, te hacemos {VIDEO_PACK_SUMMARY}. ${money(VIDEO_PACK.priceMxn)} MXN, un solo pago.
          </p>
        </div>
        {whatsappPhone && (
          <Button asChild variant="outline" className="flex-shrink-0">
            <a href={whatsappHref(`Hola, quiero el video de mi tienda de TiendaTap ($${VIDEO_PACK.priceMxn})`)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" /> Quiero mi video
            </a>
          </Button>
        )}
      </section>

      <p className="mx-auto max-w-3xl text-center text-sm text-[var(--muted)]">
        ¿Necesitas algo más grande, como pagos en línea, IA por WhatsApp u Odoo?{' '}
        <Link href="/software-a-medida" className="font-bold text-[var(--accent-text)] hover:underline">
          Conoce nuestro desarrollo de software a medida
        </Link>
      </p>

      <section aria-labelledby="faq-title" className="mx-auto max-w-3xl space-y-4">
        <h2 id="faq-title" className="m-0 text-xl font-extrabold sm:text-2xl">Preguntas frecuentes</h2>
        <div className="space-y-3">
          {FAQ.map(({ q, a }) => (
            <div key={q} className="rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-4">
              <h3 className="m-0 text-base font-extrabold">{q}</h3>
              <p className="m-0 mt-1 text-sm text-[var(--muted)]">{a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-3xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="space-y-1">
          <h2 className="m-0 text-xl font-extrabold sm:text-2xl">Activa tu catálogo hoy</h2>
          <p className="m-0 max-w-xl text-[var(--muted)]">
            Empieza gratis y sube de plan cuando tu negocio lo necesite.
          </p>
        </div>
        <div className="flex flex-shrink-0 flex-wrap gap-2">
          <Button asChild size="lg">
            <Link href="/register">Crear mi tienda</Link>
          </Button>
          {whatsappPhone && (
            <Button asChild size="lg" variant="ghost">
              <a href={whatsappHref('Hola, tengo dudas sobre los planes de TiendaTap')} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" /> Hablar con nosotros
              </a>
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
