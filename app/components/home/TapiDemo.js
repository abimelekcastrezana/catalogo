import { Check, SendHorizontal, Sparkles } from 'lucide-react';
import TapiAvatar from '@/app/components/tapi/TapiAvatar';

// Celular con una plática de ejemplo con Tapi, que se arma sola al cargar (clases .demo-in y
// .demo-typing de globals.css; con "reducir movimiento" se ve completa desde el inicio).
// Es dibujo de interfaz, no un chat que funcione: por eso va con aria-hidden y el texto de la
// portada dice lo mismo para lectores de pantalla y buscadores.
const at = (ms) => ({ '--at': `${ms}ms` });

const PRODUCTS = [
  { name: 'Pastel de chocolate', price: '$350.00' },
  { name: 'Galletas', price: '$80.00' },
];

function TapiBubble({ children, style, className = '' }) {
  return (
    <div style={style} className={`demo-in max-w-[85%] rounded-2xl rounded-bl-md bg-[var(--surface-strong)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--text)] ${className}`}>
      {children}
    </div>
  );
}

export default function TapiDemo() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[320px] select-none">
      {/* Tapi asomándose por un lado del celular */}
      <TapiAvatar motion="breathe" eager className="absolute -bottom-4 -left-28 z-10 hidden h-32 w-32 sm:block lg:-left-36 lg:h-40 lg:w-40" />

      <div className="relative rounded-[2.75rem] border-[6px] border-[var(--border-strong)] bg-[var(--card)] p-2 shadow-card">
        {/* Bocina del celular */}
        <div className="mx-auto mb-2 mt-1 h-1.5 w-16 rounded-full bg-[var(--border-strong)]" />

        <div className="flex items-center gap-2.5 border-b-2 border-[var(--border)] px-3 pb-2.5">
          <TapiAvatar eager className="h-9 w-9 rounded-full bg-[var(--accent-soft)]" />
          <div className="min-w-0">
            <p className="m-0 text-sm font-extrabold leading-tight text-[var(--text)]">Tapi</p>
            <p className="m-0 flex items-center gap-1 text-[11px] font-bold text-[var(--accent-text)]">
              <Sparkles className="h-3 w-3" strokeWidth={2.5} />
              Asistente con IA
            </p>
          </div>
        </div>

        <div className="flex min-h-[360px] flex-col gap-2.5 px-2 py-3">
          <TapiBubble style={at(200)}>¡Hola! Soy Tapi. Cuéntame, ¿qué vendes?</TapiBubble>

          <div style={at(1000)} className="demo-in ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[var(--accent)] px-3.5 py-2.5 text-[13px] font-bold leading-snug text-[var(--accent-fg)]">
            Vendo pastel de chocolate a 350 y galletas a 80
          </div>

          <div style={{ '--at': '1600ms', '--for': '1300ms' }} className="demo-typing">
            <div className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-[var(--surface-strong)] px-3.5 py-3">
              <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
              <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
              <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
            </div>
          </div>

          <TapiBubble style={at(2900)} className="space-y-2">
            <p className="m-0">¡Qué rico! Te creo estos 2 productos:</p>
            <ul className="m-0 list-none space-y-1 rounded-xl bg-[var(--card)] py-1.5 font-bold">
              {PRODUCTS.map((p) => (
                <li key={p.name} className="flex justify-between gap-3 px-2.5 py-1">
                  <span>{p.name}</span>
                  <span className="tabular-nums text-[var(--accent-text)]">{p.price}</span>
                </li>
              ))}
            </ul>
            <span className="inline-flex h-8 items-center rounded-lg bg-[var(--accent)] px-3.5 text-xs font-bold text-[var(--accent-fg)] shadow-[0_3px_0_0_var(--accent-edge)]">
              Sí, hazlos
            </span>
          </TapiBubble>

          <TapiBubble style={at(4300)}>
            <span className="mb-1 flex items-center gap-1.5 font-extrabold text-[var(--success)]">
              <Check className="h-4 w-4" strokeWidth={3} />
              ¡Listo, ya están en tu tienda!
            </span>
            ¿Les subimos una foto? Tómala desde tu celular.
          </TapiBubble>
        </div>

        <div className="mx-1 mb-1 flex h-11 items-center justify-between rounded-[1.75rem] border-2 border-[var(--border)] px-4 text-[13px] text-[var(--muted)]">
          Escríbele a Tapi…
          <SendHorizontal className="h-4 w-4" strokeWidth={2} />
        </div>
      </div>
    </div>
  );
}
