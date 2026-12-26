import Link from 'next/link';
import { Button } from '@/app/components/ui/button';

export const metadata = {
  title: 'Aviso de privacidad',
  description: 'Qué datos trata TiendaTap, para qué, cuánto tiempo se guardan y cómo ejercer tus derechos.',
  alternates: { canonical: '/privacidad' },
};

const EMAIL = 'tiendatapatencioncliente@gmail.com';

const SECTIONS = [
  ['Responsable', [
    'Tienda Tap es responsable de los datos personales que se tratan en tiendatap.com.',
  ]],
  ['Datos que tratamos', [
    ['Vendedores: correo, contraseña (guardada como hash), nombre de la tienda, WhatsApp, país, estado, ciudad, logo y catálogo.',
      'Clientes que hacen un pedido: nombre, teléfono, dirección, referencias, notas y productos pedidos.',
      'Visitantes: al dar «me gusta» a una tienda, un identificador del navegador y la dirección IP.',
      'Visitantes que platican con Tapi en la página principal: el texto que escriben se usa solo para contestarles y no se guarda; la dirección IP se usa por un día para limitar la cantidad de mensajes.'],
  ]],
  ['Para qué los usamos', [
    'Crear y mostrar tiendas, recibir y administrar pedidos, permitir que el vendedor contacte a su cliente, proteger las cuentas y evitar abusos.',
  ]],
  ['Con quién se comparten', [
    ['Con la tienda a la que haces el pedido.',
      'Con WhatsApp, cuando envías el pedido por ese medio.',
      'Con Cloudflare, que protege y transmite el tráfico del sitio.',
      'Con Meta (Facebook), para medir nuestros anuncios: en la página principal, el registro, los planes y software a medida usamos su píxel, que guarda cookies y registra las páginas que visitas, si empiezas o terminas tu registro y si tocas un botón de WhatsApp. Al registrarte, Meta puede recibir tu correo y tu WhatsApp cifrados (hash) para saber si llegaste por un anuncio. No se usa en las tiendas de los vendedores. Puedes bloquearlo desde la configuración de anuncios de Facebook o de tu navegador.'],
  ]],
  ['Agentes de inteligencia artificial', [
    'El vendedor puede conectar un asistente de IA (por ejemplo Claude, Cursor o Muse) con una llave de acceso. El asistente puede consultar y administrar la tienda, incluidos los pedidos con nombre, teléfono y dirección de los clientes. El administrador de TiendaTap también puede usar un asistente sobre las tiendas.',
    'Esos datos llegan al proveedor del asistente, que puede estar fuera de México y los trata según sus propias políticas. El vendedor puede revocar la llave en cualquier momento. TiendaTap registra los cambios que hacen los asistentes, y ellos no pueden eliminar información.',
    'Tapi, el asistente de TiendaTap, funciona con un modelo de inteligencia artificial en servidores propios de TiendaTap: lo que se le escribe no se envía a otros proveedores.',
  ]],
  ['Cuánto tiempo se guardan', [
    ['Pedidos de una tienda: de forma indefinida, mientras la tienda exista o hasta que se pida su eliminación.',
      'Cuentas y tiendas: mientras la cuenta exista o hasta que se pida su eliminación.',
      'Copia de tus pedidos en tu navegador: 7 días desde la última actualización; se borra la siguiente vez que abres una tienda. Un pedido se puede editar durante las primeras 24 horas.',
      'Carrito: queda en tu navegador hasta que lo vacíes o borres los datos del sitio.'],
  ]],
  ['Tus derechos', [
    `Puedes pedir acceso, rectificación, cancelación u oposición (derechos ARCO), o revocar tu consentimiento, escribiendo a ${EMAIL}. Indica tu nombre, cómo contactarte, la tienda relacionada y qué solicitas.`,
  ]],
  ['Cambios a este aviso', [
    'Publicaremos las actualizaciones en esta misma página.',
  ]],
];

export default function PrivacyPage() {
  return (
    <main className="page-shell">
      <div><Link href="/"><Button variant="ghost">Ir al inicio</Button></Link></div>
      <article className="mx-auto grid w-full max-w-2xl gap-6 pb-12 text-[var(--text)]">
        <header className="grid gap-1">
          <h1 className="m-0 text-3xl font-bold">Aviso de privacidad</h1>
          <p className="m-0 text-sm text-[var(--muted)]">Última actualización: 25 de diciembre de 2026</p>
        </header>
        {SECTIONS.map(([title, blocks]) => (
          <section key={title} className="grid gap-2">
            <h2 className="m-0 text-xl font-bold">{title}</h2>
            {blocks.map((block, i) => (Array.isArray(block)
              ? <ul key={i} className="m-0 grid list-disc gap-1 pl-5">{block.map((item) => <li key={item}>{item}</li>)}</ul>
              : <p key={i} className="m-0 [overflow-wrap:anywhere]">{block}</p>))}
          </section>
        ))}
      </article>
    </main>
  );
}
