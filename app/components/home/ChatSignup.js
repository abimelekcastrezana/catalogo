'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { Check, MailCheck } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import { WhatsappField } from '@/app/components/CountryFields';
import { DEFAULT_COUNTRY, buildPhone } from '@/app/lib/countries';
import { slugify, SLUG_PATTERN } from '@/app/lib/slug';
import { onceTracker, trackPixel, trackPixelCustom } from '@/app/lib/meta-pixel';

// Registro dentro del chat de Tapi (home). Son tarjetas normales, no pasan por la IA: usan el mismo
// registro y la misma confirmación de correo que /register y el panel.
//   1. Datos: negocio, WhatsApp y correo (sin contraseña).
//   2. Código de 6 números que llega al correo.
//   3. Entra a su panel; lo que platicó con Tapi pasa a las notas del Tapi del panel.

const FRIENDLY = {
  'Email already exists': 'Ya hay una cuenta con ese correo. Entra con un código desde "Iniciar sesión".',
  'Vendor slug already exists': 'Esa dirección ya la usa otra tienda. Prueba con otro nombre.',
  'Missing required fields': 'Completa todos los campos.',
  'Correo inválido': 'Revisa tu correo, parece que le falta algo.',
};

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(FRIENDLY[data.error] || data.error || 'Algo falló. Intenta de nuevo.');
  return data;
}

function Alert({ text, tone = 'error' }) {
  if (!text) return null;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`m-0 rounded-xl px-3 py-2 text-[13px] font-bold ${tone === 'error' ? 'bg-[var(--danger-soft)] text-[var(--danger)]' : 'bg-[var(--success-soft)] text-[var(--success)]'}`}
    >
      {text}
    </p>
  );
}

export default function ChatSignup({ said = [], onCancel }) {
  const router = useRouter();
  const [step, setStep] = useState('form'); // 'form' | 'code' | 'done'
  const [name, setName] = useState('');
  const [dialCountry, setDialCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [slugState, setSlugState] = useState({ status: 'idle' });
  const [code, setCode] = useState('');
  const [message, setMessage] = useState({ text: '' });
  const [loading, setLoading] = useState(false);
  const [trackStart] = useState(() => onceTracker('EmpezoRegistro', { origen: 'chat' }));
  useEffect(() => { trackPixelCustom('AbrioRegistro', { origen: 'chat' }); }, []);
  const ref = useRef(null);

  // Que se vea completa al aparecer y al cambiar de paso.
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [step]);

  // La dirección sale del nombre; si está ocupada se usa la sugerencia del servidor.
  const baseSlug = slugify(name);
  const slug = slugState.status === 'taken' && slugState.suggestion ? slugState.suggestion : baseSlug;
  useEffect(() => {
    if (!baseSlug || !SLUG_PATTERN.test(baseSlug)) { setSlugState({ status: 'idle' }); return undefined; }
    setSlugState((s) => ({ ...s, status: 'checking' }));
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/slug?slug=${encodeURIComponent(baseSlug)}`, { signal: controller.signal });
        const data = await res.json();
        setSlugState(data.available ? { status: 'available' } : { status: data.reason === 'taken' ? 'taken' : 'invalid', suggestion: data.suggestion });
      } catch {
        if (!controller.signal.aborted) setSlugState({ status: 'idle' });
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [baseSlug]);

  const register = async (event) => {
    event.preventDefault();
    if (!slug || !SLUG_PATTERN.test(slug)) { setMessage({ text: 'Escribe el nombre de tu negocio con letras o números.' }); return; }
    setLoading(true);
    setMessage({ text: '' });
    try {
      const data = await post('/api/auth/register', {
        email, vendorName: name.trim(), slug, country: dialCountry, whatsappPhone: buildPhone(dialCountry, phone),
      });
      trackPixel('CompleteRegistration', { content_name: 'chat' });
      const login = await signIn('signup', { redirect: false, token: data.signupToken });
      if (!login?.ok) throw new Error('Tu tienda quedó creada. Entra con un código desde "Iniciar sesión".');
      setStep('code');
    } catch (error) {
      setMessage({ text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const confirm = async (event) => {
    event.preventDefault();
    if (code.length !== 6) { setMessage({ text: 'El código tiene 6 números.' }); return; }
    setLoading(true);
    setMessage({ text: '' });
    try {
      await post('/api/auth/verify-email', { code });
      setStep('done');
      // Lo que contó en la home, para el Tapi de su panel (no bloquea).
      fetch('/api/assistant/handoff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: said }) }).catch(() => {});
      router.push('/dashboard');
    } catch (error) {
      setMessage({ text: error.message });
      setLoading(false);
    }
  };

  const resend = async () => {
    setMessage({ text: '' });
    try {
      await post('/api/auth/verify-email/send');
      setMessage({ text: 'Te mandé un código nuevo.', tone: 'ok' });
    } catch (error) {
      setMessage({ text: error.message });
    }
  };

  const card = 'space-y-3 rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--card)] p-3.5';

  if (step === 'done') {
    return (
      <div ref={ref} className={card} role="status">
        <p className="m-0 flex items-center gap-2 text-sm font-extrabold text-[var(--text)]">
          <Check className="h-4 w-4 text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
          ¡Listo! Te llevo a tu tienda…
        </p>
      </div>
    );
  }

  if (step === 'code') {
    return (
      <form ref={ref} onSubmit={confirm} className={card}>
        <div className="flex items-start gap-2">
          <MailCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden="true" />
          <p className="m-0 text-sm text-[var(--text)]">
            Tu tienda ya existe. Te mandé un código a <span className="font-bold [overflow-wrap:anywhere]">{email}</span>: escríbelo aquí para confirmar tu correo.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="chat-code" className="text-[13px] text-[var(--text)]">Código de 6 números</Label>
          <Input
            id="chat-code" name="code" autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
            placeholder="······" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="text-center text-xl font-black tracking-[0.5em] tabular-nums"
          />
        </div>
        <Alert {...message} />
        <Button type="submit" size="sm" disabled={loading} className="w-full">{loading ? 'Revisando…' : 'Confirmar y entrar'}</Button>
        <div className="flex flex-wrap items-center justify-center gap-x-1">
          <Button type="button" size="sm" variant="ghost" onClick={resend}>Reenviar código</Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/dashboard">Confirmar después</Link>
          </Button>
        </div>
        <p className="m-0 text-center text-xs text-[var(--muted)]">¿No llega? Revisa tu carpeta de spam o promociones.</p>
      </form>
    );
  }

  return (
    <form ref={ref} onSubmit={register} onInput={trackStart} className={card} noValidate>
      <p className="m-0 text-sm font-extrabold text-[var(--text)]">Crea tu tienda gratis</p>
      <div className="space-y-1.5">
        <Label htmlFor="chat-name" className="text-[13px] text-[var(--text)]">Nombre de tu negocio</Label>
        <Input id="chat-name" name="store" autoComplete="organization" placeholder="Dulce Tentación…" value={name} onChange={(e) => setName(e.target.value)} required />
        {slug && (
          <p className="m-0 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--muted)]" aria-live="polite">
            <span className="min-w-0 truncate">tiendatap.com/<span className="font-bold text-[var(--text)]">{slug}</span></span>
            {slugState.status === 'checking' && <span>Revisando…</span>}
            {(slugState.status === 'available' || (slugState.status === 'taken' && slugState.suggestion)) && (
              <span className="inline-flex items-center gap-1 font-bold text-[var(--success)]"><Check className="size-3" strokeWidth={2.5} aria-hidden="true" />Libre</span>
            )}
          </p>
        )}
      </div>
      <WhatsappField dialCountry={dialCountry} onDialCountryChange={setDialCountry} number={phone} onNumberChange={setPhone} />
      <div className="space-y-1.5">
        <Label htmlFor="chat-email" className="text-[13px] text-[var(--text)]">Correo</Label>
        <Input id="chat-email" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} placeholder="tu@correo.com…" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <p className="m-0 text-xs text-[var(--muted)]">Sin contraseña: te llega un código para entrar.</p>
      </div>
      <Alert {...message} />
      <Button type="submit" size="sm" disabled={loading || !name.trim() || !phone.trim() || !email.trim()} className="w-full">
        {loading ? 'Creando tu tienda…' : 'Crear mi tienda'}
      </Button>
      <p className="m-0 text-center text-[11px] text-[var(--muted)]">
        Al crear tu cuenta aceptas el <Link href="/privacidad" className="font-bold text-[var(--accent-text)] hover:underline">aviso de privacidad</Link>.
        {onCancel && (
          <>
            {' '}
            <button type="button" onClick={onCancel} className="font-bold text-[var(--accent-text)] hover:underline">Ahora no</button>
          </>
        )}
      </p>
    </form>
  );
}
