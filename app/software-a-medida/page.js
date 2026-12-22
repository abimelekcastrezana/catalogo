import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Boxes,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CreditCard,
  FileCheck2,
  FolderGit2,
  KeyRound,
  LifeBuoy,
  MessageCircle,
  Monitor,
  Plug,
  Server,
  ShieldCheck,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import JsonLd from '@/app/components/JsonLd';
import { SITE_URL, SITE_NAME, SITE_LOGO } from '@/app/lib/site';


const PAGE_TITLE = 'Desarrollo de software a medida en México';
const PAGE_DESCRIPTION =
  'Desarrollamos software a medida para tu empresa: pagos con Mercado Pago y Stripe, IA por WhatsApp, Odoo, apps y alojamiento. Agenda una llamada sin costo.';

export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/software-a-medida' },
  // Sin esto, al compartir el enlace se ve la vista previa de la página principal.
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'es_MX',
    url: '/software-a-medida',
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    images: [{ url: SITE_LOGO, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary',
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    images: [SITE_LOGO],
  },
};

// WhatsApp de la consultoría (no el CONTACT_WHATSAPP general de la plataforma).
const CHAT_WHATSAPP = '524623972014';

// Todo lo que dice esta página debe ser cierto hoy: sin cifras, logos ni testimonios inventados.

// Proyectos reales hechos por el equipo.
const CASES = [
  {
    name: 'TiendaTap',
    href: null,
    kind: 'Plataforma SaaS',
    summary: 'Esta misma plataforma: catálogos digitales para que los negocios locales vendan por WhatsApp.',
    points: [
      'Tiendas con enlace propio, buscador, carrito y pedidos por WhatsApp',
      'Tablero de pedidos en tiempo real, con avisos al negocio',
      'Panel de administración, planes y cuentas por negocio',
      'MCP para administrar la tienda desde un asistente de IA',
      'Alojada y mantenida en servidores propios',
    ],
    stack: ['Next.js', 'PostgreSQL', 'MCP', 'Servidores propios'],
  },
  {
    name: 'pizarronaereo.com',
    href: 'https://pizarronaereo.com',
    kind: 'Venta de producto digital',
    summary: 'Tienda de un producto digital descargable, de punta a punta: cobro, entrega y cuentas.',
    points: [
      'Cobros en línea con Mercado Pago integrados',
      'Descarga del producto al confirmarse el pago',
      'Inicio de sesión por correo para empresas',
      'Alojada y mantenida en servidores propios',
    ],
    stack: ['Mercado Pago', 'Inicio de sesión por correo', 'Servidores propios'],
  },
];

// Servicios agrupados por lo que resuelven.
const SERVICE_GROUPS = [
  {
    title: 'Cobra en línea',
    services: [
      {
        icon: CreditCard,
        title: 'Mercado Pago y Stripe',
        text: 'Cobros con tarjeta, suscripciones, ligas de pago y webhooks que confirman cada pago en tu sistema.',
      },
    ],
  },
  {
    title: 'Inteligencia artificial',
    services: [
      {
        icon: Bot,
        title: 'Asistente de IA por WhatsApp',
        text: 'Responde a tus clientes, toma pedidos y agenda citas a cualquier hora, con la información de tu negocio.',
      },
      {
        icon: Workflow,
        title: 'Agentes de IA',
        text: 'Hacen trabajo repetitivo por tu equipo: capturar datos, dar seguimiento, preparar reportes.',
      },
      {
        icon: Plug,
        title: 'MCPs a la medida',
        text: 'Conectan tus sistemas con asistentes como Claude o ChatGPT para consultar y operar tus datos con permisos.',
      },
    ],
  },
  {
    title: 'Sistemas para tu empresa',
    services: [
      {
        icon: Building2,
        title: 'Software empresarial a medida',
        text: 'Portales, paneles internos y apps web hechos para tu operación, con inicio de sesión para tu equipo.',
      },
      {
        icon: Boxes,
        title: 'ERP con Odoo',
        text: 'Implementación y personalización: inventario, ventas, compras, facturación y punto de venta.',
      },
      {
        icon: Monitor,
        title: 'Apps de escritorio',
        text: 'Para Windows, Mac y Linux: punto de venta, herramientas internas o programas que funcionan sin internet.',
      },
    ],
  },
  {
    title: 'Infraestructura',
    services: [
      {
        icon: Server,
        title: 'Alojamiento y mantenimiento',
        text: 'Servidores, dominios, correos, respaldos, monitoreo y actualizaciones. Nosotros lo cuidamos.',
      },
    ],
  },
];

const ALL_SERVICES = SERVICE_GROUPS.flatMap((g) => g.services);

// Compromisos: lo que el cliente puede exigir por escrito.
const COMMITMENTS = [
  {
    icon: FileCheck2,
    title: 'Precio cerrado por escrito',
    text: 'Antes de empezar recibes alcance, tiempos y precio. Sin cobros por hora que crecen solos.',
  },
  {
    icon: FolderGit2,
    title: 'El código y los datos son tuyos',
    text: 'Al terminar te entregamos el código, los accesos y la documentación. Sin amarres.',
  },
  {
    icon: TrendingUp,
    title: 'Avances cada semana',
    text: 'Ves el sistema funcionando desde las primeras entregas, no solo al final.',
  },
  {
    icon: ShieldCheck,
    title: 'Seguridad desde el inicio',
    text: 'Contraseñas cifradas, permisos por usuario, conexiones seguras y respaldos.',
  },
  {
    icon: KeyRound,
    title: 'Hecho por quien lo opera',
    text: 'Construimos y mantenemos nuestra propia plataforma en producción. Sabemos lo que pasa después de lanzar.',
  },
  {
    icon: LifeBuoy,
    title: 'Soporte en español',
    text: 'Hablas directo con quien construye tu sistema, por WhatsApp o videollamada.',
  },
];

const STEPS = [
  { title: 'Llamada sin costo', text: 'Nos cuentas tu operación y lo que quieres resolver. Te decimos si podemos ayudarte.' },
  { title: 'Propuesta', text: 'Alcance, tiempos y precio cerrado por escrito. Tú decides sin compromiso.' },
  { title: 'Construcción', text: 'Trabajamos por etapas cortas y revisas avances funcionando cada semana.' },
  { title: 'Lanzamiento', text: 'Lo publicamos, capacitamos a tu equipo y te entregamos código y accesos.' },
  { title: 'Soporte', text: 'Si lo necesitas, seguimos con alojamiento, mantenimiento y mejoras.' },
];

const STACK = [
  'Next.js', 'React', 'Node.js', 'Python', 'PostgreSQL', 'Odoo', 'Mercado Pago', 'Stripe',
  'WhatsApp Business', 'Claude', 'OpenAI', 'MCP', 'Docker', 'Linux',
];

const INDUSTRIES = [
  'Restaurantes y comida', 'Comercio y retail', 'Distribuidores y mayoreo',
  'Productos digitales', 'Servicios profesionales', 'Educación y capacitación',
];

const CALL_AGENDA = [
  'Entendemos tu negocio y el problema que quieres resolver',
  'Te decimos qué haríamos y qué no conviene construir',
  'Te damos una idea de tiempos y del rango de inversión',
];

const FAQ = [
  {
    q: '¿Cuánto cuesta un proyecto?',
    a: 'Depende del alcance. Después de la llamada te mandamos una propuesta con precio cerrado; si cambia el alcance, lo platicamos y lo acordamos por escrito antes de cobrar algo extra.',
  },
  {
    q: '¿Cuánto tarda?',
    a: 'Una integración de pagos o un asistente por WhatsApp suele tomar semanas; un sistema completo, algunos meses. En la propuesta va el calendario por etapas.',
  },
  {
    q: '¿El código es mío?',
    a: 'Sí. Al terminar te entregamos el código, los accesos a servidores y servicios, y la documentación para que cualquier equipo pueda continuarlo.',
  },
  {
    q: 'Ya tengo un sistema, ¿pueden trabajar sobre él?',
    a: 'Sí. Revisamos lo que tienes y te decimos si conviene integrarlo, mejorarlo o reemplazar partes. No proponemos rehacer todo si no hace falta.',
  },
  {
    q: '¿Quién aloja el sistema?',
    a: 'Como prefieras: en nuestros servidores, con mantenimiento incluido en un plan mensual, o en los tuyos, y te ayudamos a dejarlo listo.',
  },
  {
    q: '¿Necesito tener una tienda en TiendaTap?',
    a: 'No. Las soluciones a medida son un servicio aparte; puedes contratarlas tengas o no tu catálogo con nosotros.',
  },
  {
    q: '¿Trabajan con empresas fuera de México?',
    a: 'Sí. Las llamadas, las revisiones y el soporte son en línea.',
  },
];

const STRUCTURED_DATA = [
  {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: `${SITE_NAME} · Soluciones a medida`,
    url: `${SITE_URL}/software-a-medida`,
    description: PAGE_DESCRIPTION,
    image: `${SITE_URL}${SITE_LOGO}`,
    telephone: `+${CHAT_WHATSAPP}`,
    areaServed: 'MX',
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Soluciones de software a medida',
      itemListElement: ALL_SERVICES.map(({ title, text }) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: title, description: text },
      })),
    },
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

// Agenda de citas de Google Calendar (pública): cada reserva crea la invitación con su enlace de Meet.
// BOOKING_URL es el enlace corto para compartir; BOOKING_EMBED_URL, la misma agenda para el iframe.
const BOOKING_URL = 'https://calendar.app.google/A3FH2worDfY2sesy7';
const BOOKING_EMBED_URL =
  'https://calendar.google.com/calendar/appointments/schedules/AcZssZ1qKrlY2taUKAbKIbEK1bKAL2SDcliw8Ril1_jKaRdUGicboBQkPPVMaJBhU6wrYS38WYw_5kyI?gv=true&hl=es';

function getChatHref() {
  const text = 'Hola, tengo una duda sobre las soluciones a medida de TiendaTap.';
  return `https://wa.me/${CHAT_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

// Baja al calendario insertado en la misma página.
function BookButton({ className }) {
  return (
    <Button asChild size="lg" className={className}>
      <a href="#agendar">
        <CalendarDays aria-hidden="true" /> Agendar llamada sin costo
      </a>
    </Button>
  );
}

function SectionHeading({ id, eyebrow, title, text, center = false }) {
  return (
    <div className={`max-w-2xl space-y-2 ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && (
        <p className="m-0 text-sm font-extrabold uppercase tracking-wide text-[var(--accent-text)]">{eyebrow}</p>
      )}
      <h2 id={id} className="m-0 text-2xl font-extrabold leading-tight sm:text-4xl">{title}</h2>
      {text && <p className="m-0 text-[var(--muted)] sm:text-lg">{text}</p>}
    </div>
  );
}

const card = 'rounded-3xl border-2 border-[var(--border)] bg-[var(--card)]';

export default function SolucionesPage() {
  const chatHref = getChatHref();

  return (
    <main className="mx-auto max-w-[1200px] space-y-20 px-4 py-8 sm:space-y-28 sm:px-6 sm:py-14">
      <JsonLd data={STRUCTURED_DATA} />

      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <p className="m-0 text-sm font-extrabold uppercase tracking-wide text-[var(--accent-text)]">
            Consultoría de software
          </p>
          <h1 className="m-0 text-4xl font-extrabold leading-[1.05] sm:text-6xl">
            Software a la medida de tu empresa, hecho por quienes lo operan
          </h1>
          <p className="m-0 max-w-xl text-lg text-[var(--muted)] sm:text-xl">
            Diseñamos, construimos y alojamos lo que tu negocio necesita: pagos en línea, inteligencia
            artificial por WhatsApp, ERP con Odoo, apps y sistemas completos. Es el mismo equipo que construye
            y mantiene TiendaTap.
          </p>
          <div className="flex flex-wrap gap-2">
            <BookButton />
            <Button asChild size="lg" variant="ghost">
              <a href="#proyectos">
                Ver proyectos <ArrowRight aria-hidden="true" />
              </a>
            </Button>
          </div>
          <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm font-bold text-[var(--muted)]">
            {['Precio cerrado por escrito', 'El código es tuyo', 'Soporte en español'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <aside aria-labelledby="call-title" className={`${card} space-y-5 p-6 sm:p-8`}>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
              <CalendarDays className="h-5 w-5 text-[var(--accent-text)]" strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h2 id="call-title" className="m-0 text-lg font-extrabold">Tu primera llamada</h2>
              <p className="m-0 text-sm text-[var(--muted)]">Videollamada sin costo y sin compromiso</p>
            </div>
          </div>
          <ol className="m-0 list-none space-y-3 p-0">
            {CALL_AGENDA.map((t, i) => (
              <li key={t} className="flex items-start gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[var(--surface-strong)] text-xs font-extrabold tabular-nums"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{t}</span>
              </li>
            ))}
          </ol>
          <p className="m-0 border-t-2 border-[var(--border)] pt-4 text-sm text-[var(--muted)]">
            Después te mandamos una propuesta por escrito. Si no somos los indicados, te lo decimos.
          </p>
        </aside>
      </section>

      {/* Proyectos */}
      <section id="proyectos" aria-labelledby="cases-title" className="scroll-mt-6 space-y-8">
        <SectionHeading
          id="cases-title"
          eyebrow="Proyectos"
          title="Sistemas reales, funcionando hoy"
          text="No te mostramos maquetas: estos proyectos los construimos, los alojamos y los mantenemos nosotros."
        />
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
          {CASES.map(({ name, href, kind, summary, points, stack }) => (
            <li key={name} className={`${card} flex flex-col gap-5 p-6 sm:p-8`}>
              <div className="space-y-2">
                <p className="m-0 text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">{kind}</p>
                <h3 className="m-0 text-2xl font-extrabold">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[var(--accent-text)] hover:underline"
                    >
                      {name}
                      <ArrowUpRight className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                      <span className="sr-only">(se abre en otra pestaña)</span>
                    </a>
                  ) : (
                    name
                  )}
                </h3>
                <p className="m-0 text-[var(--muted)]">{summary}</p>
              </div>
              <ul className="m-0 flex-1 list-none space-y-2.5 p-0">
                {points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <ul aria-label="Tecnología" className="m-0 flex list-none flex-wrap gap-2 p-0">
                {stack.map((s) => (
                  <li key={s} className="rounded-full bg-[var(--surface-strong)] px-3 py-1 text-xs font-bold">
                    {s}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {/* Servicios */}
      <section aria-labelledby="services-title" className="space-y-8">
        <SectionHeading
          id="services-title"
          eyebrow="Servicios"
          title="Lo que podemos construir para ti"
          text="Desde una integración puntual hasta el sistema completo de tu empresa."
        />
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_GROUPS.flatMap((group) => group.services.map((service) => ({ ...service, group: group.title }))).map(
            ({ icon: Icon, title, text, group }) => (
              <li key={title} className={`${card} flex flex-col gap-4 p-5`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)]">
                    <Icon className="h-5 w-5 text-[var(--accent-text)]" strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="text-xs font-bold text-[var(--muted)]">{group}</span>
                </div>
                <div>
                  <h3 className="m-0 text-base font-extrabold">{title}</h3>
                  <p className="m-0 mt-1 text-sm text-[var(--muted)]">{text}</p>
                </div>
              </li>
            ),
          )}
        </ul>
      </section>

      {/* Compromisos */}
      <section aria-labelledby="trust-title" className="space-y-8 rounded-[2rem] bg-[var(--surface-strong)] px-5 py-10 sm:px-10 sm:py-14">
        <SectionHeading
          id="trust-title"
          eyebrow="Por qué trabajar con nosotros"
          title="Compromisos que firmamos"
          text="Contratar software da miedo cuando no sabes cuánto va a costar ni si te vas a quedar atado. Por eso trabajamos así."
        />
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {COMMITMENTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="space-y-2 rounded-3xl bg-[var(--card)] p-5">
              <Icon className="h-6 w-6 text-[var(--accent-text)]" strokeWidth={2} aria-hidden="true" />
              <h3 className="m-0 text-base font-extrabold">{title}</h3>
              <p className="m-0 text-sm text-[var(--muted)]">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Proceso */}
      <section aria-labelledby="steps-title" className="space-y-8">
        <SectionHeading
          id="steps-title"
          eyebrow="Cómo trabajamos"
          title="De la primera llamada al sistema funcionando"
        />
        <ol className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className={`${card} space-y-3 p-5`}>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-extrabold tabular-nums text-[var(--accent-fg)]"
              >
                {i + 1}
              </span>
              <h3 className="m-0 text-base font-extrabold">
                <span className="sr-only">Paso {i + 1}: </span>
                {title}
              </h3>
              <p className="m-0 text-sm text-[var(--muted)]">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Tecnología e industrias */}
      <section className="grid gap-10 lg:grid-cols-2">
        <div aria-labelledby="stack-title" role="group" className="space-y-5">
          <SectionHeading id="stack-title" eyebrow="Tecnología" title="Herramientas probadas" />
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {STACK.map((s) => (
              <li key={s} className="rounded-full border-2 border-[var(--border)] bg-[var(--card)] px-4 py-2 text-sm font-bold">
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div aria-labelledby="industries-title" role="group" className="space-y-5">
          <SectionHeading id="industries-title" eyebrow="Para quién" title="Negocios de todos los tamaños" />
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
            {INDUSTRIES.map((s) => (
              <li key={s} className="flex items-center gap-2.5 text-sm font-bold">
                <Check className="h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Preguntas */}
      <section aria-labelledby="faq-title" className="mx-auto max-w-3xl space-y-6">
        <SectionHeading id="faq-title" title="Preguntas frecuentes" center />
        <div className="space-y-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className={`${card} group rounded-2xl`}>
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 p-4 text-base font-extrabold [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown
                  className="h-5 w-5 flex-shrink-0 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </summary>
              <p className="m-0 px-4 pb-4 text-sm text-[var(--muted)]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Agendar */}
      <section
        id="agendar"
        aria-labelledby="book-title"
        className="grid scroll-mt-6 gap-8 rounded-[2rem] border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-5 sm:p-10 lg:grid-cols-[1fr_1.5fr]"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="m-0 text-sm font-extrabold uppercase tracking-wide text-[var(--accent-text)]">Agenda tu llamada</p>
            <h2 id="book-title" className="m-0 text-2xl font-extrabold leading-tight sm:text-4xl">
              Platiquemos de tu proyecto
            </h2>
            <p className="m-0 text-[var(--muted)] sm:text-lg">
              Escoge el día y la hora que te acomoden. Te llega la invitación por correo con el enlace de Google Meet.
            </p>
          </div>
          <ul className="m-0 list-none space-y-2.5 p-0">
            {['Videollamada por Google Meet', 'Sin costo y sin compromiso', 'Propuesta por escrito después de la llamada'].map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-sm font-bold">
                <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="ghost">
              <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight aria-hidden="true" /> Abrir en otra pestaña
              </a>
            </Button>
            {chatHref && (
              <Button asChild variant="ghost">
                <a href={chatHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden="true" /> Prefiero escribir por WhatsApp
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="overflow-hidden rounded-3xl border-2 border-[var(--border)] bg-[var(--card)]">
          <iframe
            src={BOOKING_EMBED_URL}
            title="Agenda una llamada con el equipo de TiendaTap"
            loading="lazy"
            className="block h-[640px] w-full border-0 sm:h-[720px]"
          />
        </div>
      </section>

      <p className="text-center text-sm text-[var(--muted)]">
        ¿Buscas un catálogo para tu negocio?{' '}
        <Link href="/planes" className="font-bold text-[var(--accent-text)] hover:underline">Ver planes de TiendaTap</Link>
      </p>
    </main>
  );
}
