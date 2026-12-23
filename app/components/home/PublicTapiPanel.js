'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { MessageCircle, SendHorizontal, Sparkles, X } from 'lucide-react';
import TapiAvatar from '@/app/components/tapi/TapiAvatar';
import { Button } from '@/app/components/ui/button';
import {
  PUBLIC_TAPI_GREETING, PUBLIC_TAPI_MAX_CHARS, PUBLIC_TAPI_SOFT_LIMIT, QUICK_BUTTONS, REGISTER_NUDGE,
  matchQuestion, whatsappHref,
} from '@/app/lib/public-tapi';

// Ventana del chat público de Tapi (home). No guarda nada: la plática vive mientras la página esté
// abierta. Lo común (botones de preguntas) se contesta aquí mismo, sin el modelo. Si Tapi está
// ocupado o apagado, contesta con la pregunta frecuente más parecida; si se pasa del límite, WhatsApp.
// El objetivo es que se registre: adentro, su propio Tapi le arma la tienda.

// La tarjeta de registro se descarga hasta que la piden.
const ChatSignup = dynamic(() => import('./ChatSignup'), { ssr: false, loading: () => null });

// "Quiero crear mi tienda", "regístrame", "va, hagámosla": abre el registro sin pasar por el modelo.
const WANTS_SIGNUP = /\b(registr\w*|reg[ií]strame|crear?\s+(mi|una)\s+(tienda|cuenta)|abrir\s+(mi|una)\s+tienda|quiero\s+(mi|una|la)\s+tienda|empez(ar|emos)|hag[aá]mosla)\b/i;

const plain = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const uid = () => Math.random().toString(36).slice(2, 10);
const HISTORY = 8; // el servidor también recorta

// Las respuestas fijas invitan a registrarse, salvo las que ya llevan a WhatsApp.
const withNudge = (q) => (q.key === 'armado' || q.key === 'go' ? q.answer : `${q.answer} ${REGISTER_NUDGE}`);
// El armado y el Plan Go se piden por WhatsApp: su respuesta lleva el botón con el mensaje ya escrito.
const whatsappFor = (q) => (q.key === 'armado' || q.key === 'go' ? q.key : false);
const BUSY_INTRO = 'Ahorita estoy atendiendo a muchas personas, pero esto te puede servir:';
const BUSY_MENU = 'Ahorita estoy atendiendo a muchas personas. Mientras, aquí tienes las preguntas más comunes, o escríbenos por WhatsApp y te atiende alguien del equipo.';
const LIMIT_TEXT = '¡Me encantó platicar contigo! Ya llegamos al límite de mensajes por hoy. Para seguir, escríbenos por WhatsApp y una persona del equipo te atiende.';
const SOFT_LIMIT_TEXT = `Ya resolvimos varias dudas. Lo mejor ahora es que lo pruebes: ${REGISTER_NUDGE} Si prefieres hablar con una persona, escríbenos por WhatsApp.`;

export default function PublicTapiPanel({ open, onClose, whatsappPhone }) {
  const [messages, setMessages] = useState([{ id: 'hola', role: 'assistant', content: PUBLIC_TAPI_GREETING, menu: true }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, waiting]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const add = (...items) => setMessages((prev) => [...prev, ...items.map((m) => ({ id: uid(), ...m }))]);
  const userCount = messages.filter((m) => m.role === 'user').length;

  // "Crear mi tienda gratis": Tapi abre el registro aquí mismo (una sola tarjeta).
  const startSignup = () => {
    setMessages((prev) => (prev.some((m) => m.kind === 'signup')
      ? prev
      : [...prev, { id: uid(), role: 'assistant', content: '¡Va! Con estos datos creo tu tienda. Sin contraseña: te llega un código a tu correo.' }, { id: uid(), role: 'assistant', kind: 'signup' }]));
  };
  const cancelSignup = () => setMessages((prev) => prev.filter((m) => m.kind !== 'signup'));
  // Lo que el visitante contó (para el Tapi de su panel).
  const said = messages.filter((m) => m.role === 'user').map((m) => m.content);

  // Sin el modelo: la pregunta frecuente más parecida, o el menú de preguntas y WhatsApp.
  const fallback = useCallback((said) => {
    const q = matchQuestion(said);
    if (q) add({ role: 'assistant', content: `${BUSY_INTRO} ${withNudge(q)}`, whatsapp: whatsappFor(q) });
    else add({ role: 'assistant', content: BUSY_MENU, menu: true, whatsapp: true });
  }, []);

  const askQuick = (q) => {
    if (busy) return;
    add({ role: 'user', content: q.label }, { role: 'assistant', content: withNudge(q), whatsapp: whatsappFor(q) });
  };

  const send = async (event) => {
    event?.preventDefault();
    const said = text.trim().slice(0, PUBLIC_TAPI_MAX_CHARS);
    if (!said || busy) return;
    setText('');
    const userMsg = { id: uid(), role: 'user', content: said };
    const history = [...messages, userMsg];
    setMessages(history);

    if (WANTS_SIGNUP.test(plain(said))) { startSignup(); return; }

    // Plática larga: cerrar invitando a registrarse (también cuida el servidor).
    if (userCount + 1 > PUBLIC_TAPI_SOFT_LIMIT) {
      add({ role: 'assistant', content: SOFT_LIMIT_TEXT, whatsapp: true });
      return;
    }

    setBusy(true);
    setWaiting(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const replyId = uid();
    let reply = '';
    try {
      const res = await fetch('/api/assistant/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.filter((m) => m.content).slice(-HISTORY).map(({ role, content }) => ({ role, content })) }),
        signal: controller.signal,
      });
      if (res.status === 429) { add({ role: 'assistant', content: LIMIT_TEXT, whatsapp: true }); return; }
      if (!res.ok || !res.body) { fallback(said); return; }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let failed = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.type === 'text') {
            setWaiting(false);
            const first = !reply;
            reply += ev.delta;
            if (first) setMessages((prev) => [...prev, { id: replyId, role: 'assistant', content: reply }]);
            else setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, content: reply } : m)));
          } else if (ev.type === 'busy') {
            failed = true;
          }
        }
      }
      if (failed && !reply.trim()) fallback(said);
    } catch (error) {
      if (error?.name !== 'AbortError' && !reply.trim()) fallback(said);
    } finally {
      setBusy(false);
      setWaiting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Chat con Tapi, el asistente con IA de TiendaTap"
      data-state="open"
      className="sheet-bottom fixed inset-x-0 bottom-0 z-50 flex h-[min(88dvh,640px)] flex-col overflow-hidden rounded-t-3xl border-2 border-[var(--border-strong)] bg-[var(--card)] shadow-card sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[min(640px,calc(100dvh-2rem))] sm:w-[390px] sm:rounded-3xl"
    >
      <header className="flex items-center gap-3 border-b-2 border-[var(--border)] px-4 py-3">
        <TapiAvatar eager className="h-11 w-11 flex-shrink-0 rounded-full bg-[var(--accent-soft)]" />
        <div className="min-w-0 flex-1">
          <p className="m-0 font-extrabold leading-tight">Tapi</p>
          <p className="m-0 flex items-center gap-1 text-xs font-bold text-[var(--accent-text)]">
            <Sparkles className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
            Asistente con IA de TiendaTap
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar chat" className="icon-btn hit">
          <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div ref={listRef} aria-live="polite" className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-4 py-4">
        {messages.map((m) => (m.kind === 'signup' ? (
          <ChatSignup key={m.id} said={said} onCancel={cancelSignup} />
        ) : (
          <div key={m.id} className={`flex flex-col gap-2 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <p
              className={`m-0 max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-snug ${
                m.role === 'user'
                  ? 'rounded-br-md bg-[var(--accent)] font-bold text-[var(--accent-fg)]'
                  : 'rounded-bl-md bg-[var(--surface-strong)] text-[var(--text)]'
              }`}
            >
              {m.content}
            </p>
            {m.menu && (
              <div className="flex max-w-[95%] flex-wrap gap-1.5">
                {QUICK_BUTTONS.map((q) => (
                  <button
                    key={q.key}
                    type="button"
                    disabled={busy}
                    onClick={() => askQuick(q)}
                    className="rounded-full border-2 border-[var(--border-strong)] bg-[var(--card)] px-3 py-1.5 text-[13px] font-bold text-[var(--text)] transition-[border-color,color,scale] duration-100 ease-out hover:border-[var(--accent)] hover:text-[var(--accent-text)] active:scale-[0.96] disabled:opacity-50"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}
            {m.whatsapp && (
              <Button asChild size="sm" variant="whatsapp">
                <a href={whatsappHref(whatsappPhone, typeof m.whatsapp === 'string' ? m.whatsapp : 'duda')} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden="true" /> Escríbenos por WhatsApp
                </a>
              </Button>
            )}
          </div>
        )))}
        {waiting && (
          <div className="flex w-fit gap-1 rounded-2xl rounded-bl-md bg-[var(--surface-strong)] px-3.5 py-3" aria-label="Tapi está escribiendo">
            <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
            <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
            <span className="tapi-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]" />
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t-2 border-[var(--border)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {/* Con el registro abierto, los botones de abajo ya sobran. */}
        {!messages.some((m) => m.kind === 'signup') && (
        <div className="flex items-center gap-1">
          <Button type="button" size="sm" onClick={startSignup}>Crear mi tienda gratis</Button>
          <Button asChild size="sm" variant="ghost" className="px-2.5">
            <a href={whatsappHref(whatsappPhone, 'armado')} target="_blank" rel="noopener noreferrer">Que me la armen</a>
          </Button>
          <Button asChild size="sm" variant="ghost" className="px-2.5">
            <a href={whatsappHref(whatsappPhone, 'go')} target="_blank" rel="noopener noreferrer">Plan Go</a>
          </Button>
        </div>
        )}
        <form onSubmit={send} className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            name="mensaje"
            aria-label="Escribe tu pregunta para Tapi"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={PUBLIC_TAPI_MAX_CHARS}
            placeholder="Escribe tu pregunta…"
            autoComplete="off"
            className="input h-11 min-w-0 flex-1 text-base"
          />
          <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label="Enviar">
            <SendHorizontal aria-hidden="true" />
          </Button>
        </form>
        <p className="m-0 text-center text-[11px] text-[var(--muted)]">Tapi usa IA y puede equivocarse. No guardamos esta plática.</p>
      </div>
    </div>
  );
}
