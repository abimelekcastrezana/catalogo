"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, Camera, Check, EyeOff, ImagePlus, Loader2, Pencil, Plus, Quote, RotateCcw, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import TapiAvatar from "./TapiAvatar";
import { TAPI_OUTFITS, TAPI_COLORS, TAPI_NAME_MAX } from "@/app/lib/tapi";
import { PLANS } from "@/app/lib/plans";
import { emit, NEW_PRODUCT_EVENT, OPEN_QR_EVENT } from "@/app/lib/editor-events";
import { prepareImageFile } from "@/app/lib/imageClient";
import { thumbPath, uploadUrl } from "@/app/lib/images";

const MIN_W = 340;
const DEFAULT_W = 420;
const MAX_HISTORY = 40;
const DESKTOP = "(min-width: 1024px)";

const maxWidth = () => Math.min(760, Math.round(window.innerWidth * 0.6));
const clampWidth = (w) => Math.max(MIN_W, Math.min(maxWidth(), w));
const uid = () => Math.random().toString(36).slice(2, 10);
const plain = (text) => text.replace(/\p{Extended_Pictographic}\uFE0F?\s?/gu, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*[*-]\s+/gm, "• ");

function useMedia(query) {
  const [match, setMatch] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}

// Historial por tienda en este navegador (solo texto; nada sensible).
const storageKey = (vendorId) => `tapi:chat:${vendorId}`;
function loadHistory(vendorId) {
  try { return JSON.parse(localStorage.getItem(storageKey(vendorId)) || "[]"); } catch { return []; }
}

// Lo que se manda al servidor: solo texto de usuario y de Tapi. Las propuestas y resultados van
// como texto para que Tapi sepa qué pasó.
function toServer(messages) {
  return messages.flatMap((m) => {
    if (m.kind === "proposal") {
      const state = { done: "El usuario confirmó y se hizo", declined: "El usuario NO autorizó", pending: "Propuse (esperando confirmación)", error: "Falló" }[m.state] || "Propuse";
      return [{ role: "assistant", content: `${state}: ${m.lines.join("; ")}` }];
    }
    if (m.kind === "upload") {
      const said = { done: `El usuario subió: ${m.label}.`, skipped: `El usuario dejó para después: ${m.label}.` }[m.state] || `Le pedí: ${m.label} (aún no la sube).`;
      return [{ role: "assistant", content: said }];
    }
    if (m.kind === "product-form") {
      return m.state === "done" ? [{ role: "assistant", content: `El usuario creó el producto «${m.product.name}» a $${m.product.price}.` }] : [];
    }
    if (m.kind === "slogans") return m.state === "done" ? [] : [{ role: "assistant", content: "Le mostré 3 frases para elegir (aún no elige)." }];
    if (m.kind === "error" || m.kind === "status" || m.kind === "picker" || m.kind === "quota") return [];
    return m.content?.trim() ? [{ role: m.role, content: m.content }] : [];
  }).slice(-24);
}

// Atajos: lo común se resuelve con tarjetas, sin que el modelo decida nada.
const QUICK = [
  { key: "product", label: "Nuevo producto", Icon: Plus },
  { key: "photo", label: "Subir foto", Icon: Camera },
  { key: "logo", label: "Mi logo", Icon: ImagePlus },
  { key: "slogan", label: "Mi frase", Icon: Quote },
];
const QUICK_SAY = { product: "Quiero agregar un producto", photo: "Quiero subir una foto", logo: "Quiero subir mi logo", slogan: "Ayúdame con la frase de mi tienda" };
const QUICK_REPLY = { product: "¡Claro! Escribe el nombre y el precio:", photo: "¡Claro! ¿De cuál es la foto?", logo: "¡Claro! Sube tu logo aquí:", slogan: "¡Claro! Te propongo estas según lo que vendes. Toca la que te guste o escribe la tuya:" };
const sloganCard = () => ({ id: uid(), role: "assistant", kind: "slogans", state: "pending" });

// Lo que el usuario escribe y se resuelve con una tarjeta. Con precio ("vendo X a 200") va al modelo,
// que lo convierte en la tarjeta de confirmar.
function quickIntent(text) {
  const t = text.toLowerCase();
  if (/(?<!\p{L})logo(?!\p{L})/u.test(t)) return "logo";
  if (/(?<!\p{L})(fotos?|im[aá]gen(es)?)(?!\p{L})/u.test(t)) return "photo";
  if (/(?<!\p{L})(frase|slogan|eslogan)(?!\p{L})/u.test(t)) return "slogan";
  if (/(?<!\p{L})productos?(?!\p{L})/u.test(t) && /(nuev|otro|agreg|añad|crea|hacer|haz|sub|alta|meter|poner|registr)/u.test(t) && !/\d/.test(t)) return "product";
  return null;
}

// Opciones numeradas de frase ("1. … 2. … 3. …") para tocarlas en vez de escribir "la 2".
function sloganOptions(text, asked = "") {
  if (!/frase|slogan|eslogan/i.test(`${text} ${asked}`)) return [];
  const found = [...text.matchAll(/(?:^|\s)\d[.)]\s*([^\n]+?)(?=\s+\d[.)]\s|\n|$)/g)]
    .map((m) => m[1].split(/\s*¿/)[0].trim().replace(/^["«“]|["»”]$/g, "").replace(/\.$/, "").replace(/^["«“]|["»”]$/g, "").trim())
    .filter((o) => o.length >= 3 && o.length <= 80);
  return found.length >= 2 ? found.slice(0, 4) : [];
}

const SUGGESTIONS = [
  "Quiero subir mi logo",
  "Ayúdame a agregar mis primeros productos",
  "Escríbeme la frase de mi tienda",
  "¿Cómo van mis pedidos?",
];

export default function TapiPanel({ open, vendorId, storeName, hasLogo, hasSlogan, look, greet, onClose, onHide, onLookChange }) {
  const router = useRouter();
  const desktop = useMedia(DESKTOP);
  const [messages, setMessages] = useState(() => loadHistory(vendorId));
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useEffect(() => { busyRef.current = busy; }, [busy]);
  const [status, setStatus] = useState("");
  const [width, setWidth] = useState(DEFAULT_W);
  const [pencil, setPencil] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmHide, setConfirmHide] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);

  // La plática vive en el servidor (por tienda) para seguirla en otro dispositivo; el navegador
  // guarda una copia para pintar al instante. Al abrir, manda la del servidor si es distinta.
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch("/api/assistant/conversation")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive) return;
        if (data?.messages?.length) setMessages((prev) => (busyRef.current ? prev : data.messages));
        setSynced(true);
      })
      .catch(() => alive && setSynced(true));
    return () => { alive = false; };
  }, [vendorId]);

  // Guardar historial: copia local al momento y en el servidor cuando Tapi termina de hablar.
  useEffect(() => {
    const keep = messages.filter((m) => m.kind !== "status" && m.kind !== "quota").slice(-MAX_HISTORY);
    try { localStorage.setItem(storageKey(vendorId), JSON.stringify(keep)); } catch { /* lleno o privado */ }
    if (!synced || busy) return;
    const t = setTimeout(() => {
      fetch("/api/assistant/conversation", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: keep }) }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [messages, vendorId, synced, busy]);

  // Ancho recordado.
  useEffect(() => {
    const saved = Number(localStorage.getItem("tapi:w"));
    if (saved) setWidth(clampWidth(saved));
  }, []);

  // Pantalla partida en escritorio: el panel de la tienda se recorre.
  useEffect(() => {
    const html = document.documentElement;
    if (open && desktop) {
      html.style.setProperty("--tapi-w", `${width}px`);
      html.classList.add("tapi-open");
    } else {
      html.classList.remove("tapi-open");
    }
    return () => html.classList.remove("tapi-open");
  }, [open, desktop, width]);

  // En celular la ventana es modal: Escape cierra y el fondo no se desplaza.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape" && !desktop) onClose(); };
    window.addEventListener("keydown", onKey);
    if (!desktop) document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, desktop, onClose]);

  // Saludo al abrir sin plática: desde los primeros pasos, o siempre que la tienda no tenga logo.
  useEffect(() => {
    if (!open || (!greet && hasLogo)) return;
    setMessages((prev) => {
      if (prev.length) return prev;
      const hello = `¡Hola! Soy ${look.name}. Te ayudo a armar ${storeName}.`;
      // Primero el logo; si no tiene, lo salta y seguimos con los productos.
      if (!hasLogo) {
        return [
          { id: uid(), role: "assistant", content: `${hello} Empecemos por tu logo: si tienes uno, súbelo aquí. Si no, toca «No tengo» y seguimos con tus productos.` },
          uploadMsg({ target: "logo" }),
        ];
      }
      return [{ id: uid(), role: "assistant", content: `${hello} Para empezar, ¿qué vendes?` }];
    });
  }, [open, greet, look.name, storeName, hasLogo]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status, open]);

  const patch = (id, change) => setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...(typeof change === "function" ? change(m) : change) } : m)));

  const doAction = useCallback((destino) => {
    if (destino === "nuevo_producto") { if (!window.location.pathname.endsWith("/dashboard")) router.push("/dashboard"); setTimeout(() => emit(NEW_PRODUCT_EVENT), 300); }
    if (destino === "compartir") emit(OPEN_QR_EVENT);
    if (destino === "perfil") router.push("/dashboard/profile");
    if (destino === "pedidos") router.push("/dashboard/orders");
    if (destino === "categorias") router.push("/dashboard/categories");
    if (destino === "planes") window.open("/planes", "_blank", "noopener");
    if (!desktop && destino !== "planes") onClose();
  }, [desktop, onClose, router]);

  // Un turno: manda la plática y va pintando la respuesta conforme llega.
  const ask = useCallback(async (history) => {
    setBusy(true);
    setStatus("");
    const replyId = uid();
    const controller = new AbortController();
    abortRef.current = controller;
    let gotText = false;
    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: toServer(history) }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        if (data.code === "quota") {
          setMessages((prev) => [...prev, { id: uid(), role: "assistant", kind: "quota", state: "out", limit: data.limit, plan: data.plan, resetsOn: data.resetsOn }]);
          return;
        }
        throw new Error(data.error || "No pude responder");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.type === "text") {
            setStatus("");
            if (!gotText) {
              gotText = true;
              setMessages((prev) => [...prev, { id: replyId, role: "assistant", content: event.delta }]);
            } else {
              patch(replyId, (m) => ({ content: m.content + event.delta }));
            }
          } else if (event.type === "reset") {
            // El servidor descartó lo que Tapi escribió (decía que algo estaba hecho y no lo estaba).
            if (gotText) setMessages((prev) => prev.filter((m) => m.id !== replyId));
            gotText = false;
          } else if (event.type === "status") {
            setStatus(event.text);
          } else if (event.type === "action") {
            doAction(event.destino);
          } else if (event.type === "slogans") {
            setMessages((prev) => (prev.some((m) => m.kind === "slogans" && m.state === "pending") ? prev : [...prev, sloganCard()]));
          } else if (event.type === "upload") {
            setMessages((prev) => (prev.some((m) => m.kind === "upload" && m.state === "pending" && m.target === event.target && m.productId === event.productId)
              ? prev
              : [...prev, uploadMsg(event)]));
          } else if (event.type === "proposal") {
            setMessages((prev) => [...prev, { id: uid(), role: "assistant", kind: "proposal", token: event.token, lines: event.lines, state: "pending" }]);
          } else if (event.type === "error") {
            setMessages((prev) => [...prev, { id: uid(), role: "assistant", kind: "error", content: event.message }]);
          } else if (event.type === "quota") {
            // Quedan pocos mensajes en la semana: un aviso (sin repetirlo en cada mensaje).
            setMessages((prev) => [...prev.filter((m) => !(m.kind === "quota" && m.state === "low")), { id: uid(), role: "assistant", kind: "quota", state: "low", remaining: event.remaining, resetsOn: event.resetsOn }]);
          }
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessages((prev) => [...prev, { id: uid(), role: "assistant", kind: "error", content: error.message || "No pude responder. Intenta de nuevo." }]);
      }
    } finally {
      setBusy(false);
      setStatus("");
      abortRef.current = null;
    }
  }, [doAction]);

  const send = (text) => {
    const content = (text ?? draft).trim();
    if (!content || busy) return;
    setDraft("");
    const intent = quickIntent(content);
    if (intent) { quick(intent, content); return; }
    const next = [...messages, { id: uid(), role: "user", content }];
    setMessages(next);
    ask(next);
  };

  // Sí / No en la tarjeta de cambios.
  const decide = async (msg, accept) => {
    if (!accept) {
      const next = messages.map((m) => (m.id === msg.id ? { ...m, state: "declined" } : m));
      setMessages(next);
      ask([...next, { id: uid(), role: "user", content: "No, mejor no lo hagas.", hidden: true }]);
      return;
    }
    patch(msg.id, { state: "working" });
    try {
      const res = await fetch("/api/assistant/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: msg.token }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo hacer");
      const failed = data.results.filter((r) => !r.ok);
      const updated = { state: failed.length ? "error" : "done", errors: failed.map((r) => `${r.line}: ${r.error}`), token: null };
      // Junto a cada producto recién creado, su botón para subir foto.
      const uploads = data.results.filter((r) => r.upload).map((r) => uploadMsg(r.upload));
      const next = [...messages.map((m) => (m.id === msg.id ? { ...m, ...updated } : m)), ...uploads];
      setMessages(next);
      router.refresh();
      if (uploads.length && !failed.length) {
        // Tapi no sigue hasta que suban las fotos (el modelo chico se adelantaba a decir que ya estaban).
        const tip = { id: uid(), role: "assistant", content: `¡Listo! Ahora toca «Subir foto»${uploads.length > 1 ? " en cada producto" : ""}. Una buena foto vende mucho más. Si no la tienes a la mano, toca «Después».` };
        setMessages([...next.slice(0, next.length - uploads.length), tip, ...uploads]);
        return;
      }
      ask([...next, { id: uid(), role: "user", content: failed.length ? `Algunas cosas fallaron: ${updated.errors.join("; ")}` : "Listo, ya lo confirmé.", hidden: true }]);
    } catch (error) {
      patch(msg.id, { state: "error", errors: [error.message] });
    }
  };

  // Foto subida desde una tarjeta del chat.
  // Foto subida (o dejada para después) desde una tarjeta del chat.
  const resolveUpload = (msg, changes) => {
    const next = messages.map((m) => (m.id === msg.id ? { ...m, ...changes } : m));
    setMessages(next);
    if (changes.state === "done") router.refresh();
    // Cuando ya no queda ninguna tarjeta pendiente, Tapi sigue con el siguiente paso.
    const left = next.filter((m) => m.kind === "upload" && m.state === "pending");
    if (left.length || busy) return;
    const batch = next.filter((m) => m.kind === "upload" && m.target === msg.target).slice(-12);
    const skipped = batch.some((m) => m.state === "skipped");
    const logo = msg.target === "logo";
    // Después de las fotos sigue la frase: tarjeta directa, sin preguntarle al modelo.
    if (!logo && !hasSlogan && !next.some((m) => m.kind === "slogans")) {
      setMessages([...next, { id: uid(), role: "assistant", content: `${skipped ? "Va, las fotos después." : "¡Muy bien!"} Ahora la frase de tu tienda. Toca la que te guste o escribe la tuya:` }, sloganCard()]);
      return;
    }
    const note = logo
      ? (changes.state === "done" ? "Ya subí el logo." : "No tengo logo por ahora.")
      : (skipped ? "Las fotos que faltan las subo después." : "Ya subí las fotos.");
    ask([...next, { id: uid(), role: "user", content: note, hidden: true }]);
  };
  // Botón de cámara: el usuario elige qué foto subir, sin depender del modelo.
  const quick = (key, said) => {
    if (busy) return;
    const user = { id: uid(), role: "user", content: said || QUICK_SAY[key] };
    const card = key === "slogan"
      ? sloganCard()
      : key === "product"
      ? { id: uid(), role: "assistant", kind: "product-form", state: "pending", requestId: `${uid()}${uid()}` }
      : key === "photo"
        ? { id: uid(), role: "assistant", kind: "picker", state: "pending" }
        : uploadMsg({ target: "logo" });
    setMessages((prev) => [...prev, user, { id: uid(), role: "assistant", content: QUICK_REPLY[key] }, card]);
  };

  // De la lista de fotos se eligió qué subir: sale su tarjeta.
  const pickFrom = (msg, target) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msg.id ? { ...m, state: "done" } : m)),
      ...(prev.some((m) => m.kind === "upload" && m.state === "pending" && m.target === target.target && m.productId === (target.productId || null)) ? [] : [uploadMsg(target)]),
    ]);
  };
  const closePicker = (msg) => setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, state: "closed" } : m)));

  // Producto creado desde su tarjeta: enseguida, su foto.
  const productCreated = (msg, product) => {
    setMessages((prev) => [
      ...prev.map((m) => (m.id === msg.id ? { ...m, state: "done", product } : m)),
      { id: uid(), role: "assistant", content: "¡Listo! Ahora súbele su foto. Si no la tienes a la mano, toca «Después»." },
      uploadMsg({ target: "product", productId: product.id, label: product.name }),
    ]);
    router.refresh();
  };

  // Frase elegida tocando una de las opciones de Tapi.
  const [sloganSaving, setSloganSaving] = useState("");
  const pickSlogan = async (slogan) => {
    if (busy || sloganSaving) return;
    setSloganSaving(slogan);
    try {
      const res = await fetch("/api/assistant/quick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "set_slogan", slogan }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar la frase");
      const next = [...messages.map((m) => (m.kind === "slogans" && m.state === "pending" ? { ...m, state: "done", chosen: slogan } : m)), { id: uid(), role: "user", content: `Quiero «${slogan}»` }, { id: uid(), role: "assistant", content: `¡Listo! Tu frase ahora es «${slogan}».` }];
      setMessages(next);
      router.refresh();
      ask([...next, { id: uid(), role: "user", content: "Ya quedó la frase. ¿Qué sigue?", hidden: true }]);
    } catch (e) {
      setMessages((prev) => [...prev, { id: uid(), role: "assistant", kind: "error", content: e.message }]);
    } finally {
      setSloganSaving("");
    }
  };
  const uploaded = (msg, result) => resolveUpload(msg, { state: "done", url: result.url });
  const skipUpload = (msg) => resolveUpload(msg, { state: "skipped" });

  const restart = () => {
    abortRef.current?.abort();
    setMessages([]);
    setStatus("");
  };

  // Barra para cambiar el ancho (escritorio): arrastre o flechas del teclado.
  const startResize = (event) => {
    event.preventDefault();
    const html = document.documentElement;
    html.classList.add("tapi-resizing");
    const move = (e) => setWidth(clampWidth(window.innerWidth - e.clientX));
    const up = () => {
      html.classList.remove("tapi-resizing");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setWidth((w) => { localStorage.setItem("tapi:w", String(w)); return w; });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const resizeKey = (e) => {
    const step = e.key === "ArrowLeft" ? 24 : e.key === "ArrowRight" ? -24 : 0;
    if (!step) return;
    e.preventDefault();
    setWidth((w) => { const n = clampWidth(w + step); localStorage.setItem("tapi:w", String(n)); return n; });
  };

  if (!open) return null;

  const visible = messages.filter((m) => !m.hidden);
  const thinking = busy && (!visible.length || visible[visible.length - 1].role === "user" || visible[visible.length - 1].kind === "proposal" || Boolean(status));

  const panel = (
    <div className="flex h-full flex-col bg-[var(--surface)] text-[var(--text)]">
      {/* Encabezado: Tapi grande arriba */}
      <div className="relative shrink-0 border-b-2 border-[var(--border)] px-4 pb-2 pt-3">
        <div className="absolute right-2 top-2 flex items-center gap-1">
          {visible.length > 0 && !editing && (
            <Button variant="ghost" size="icon" onClick={restart} aria-label="Empezar plática nueva" title="Empezar plática nueva"><RotateCcw aria-hidden="true" /></Button>
          )}
          <Button variant="ghost" size="icon" onClick={() => setConfirmHide(true)} aria-label={`Ocultar a ${look.name}`} title={`Ocultar a ${look.name}`}><EyeOff aria-hidden="true" /></Button>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Cerrar" title="Cerrar"><X aria-hidden="true" /></Button>
        </div>
        <div className="flex flex-col items-center">
          <div className="relative">
            <button
              type="button"
              onClick={() => setPencil((p) => !p)}
              aria-label={`${look.name}: tócalo para personalizarlo`}
              aria-expanded={pencil}
              className="rounded-full transition-[scale] duration-150 active:scale-[0.96]"
            >
              <span className={`block ${thinking ? "tapi-thinking" : ""}`}>
                <TapiAvatar color={look.color} outfit={look.outfit} motion="loop" eager className="size-24 lg:size-28" />
              </span>
            </button>
            {pencil && !editing && (
              <button
                type="button"
                onClick={() => { setEditing(true); setPencil(false); }}
                aria-label={`Cambiar nombre o apariencia de ${look.name}`}
                className="anim-pop-in absolute -right-2 -top-1 flex size-9 items-center justify-center rounded-full border-2 border-[var(--border-strong)] bg-[var(--card)] text-[var(--accent-text)] shadow-[var(--shadow)]"
              >
                <Pencil className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          <p className="font-black leading-tight">{look.name}</p>
          <p className="min-h-4 text-xs leading-4 text-[var(--muted)]" aria-live="polite">{status || (busy ? "Pensando…" : "")}</p>
        </div>
        {confirmHide && (
          <div className="anim-pop-in mt-3 space-y-2 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-3 text-sm" role="alertdialog" aria-label={`Ocultar a ${look.name}`}>
            <p>¿Ocultar a {look.name}? Lo regresas cuando quieras desde <span className="font-bold">Perfil</span>.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmHide(false)}>Cancelar</Button>
              <Button size="sm" onClick={() => { setConfirmHide(false); onHide(); }}>Ocultar</Button>
            </div>
          </div>
        )}
      </div>

      {editing ? (
        <LookEditor look={look} onCancel={() => setEditing(false)} onSave={async (next) => { await onLookChange(next); setEditing(false); }} />
      ) : (
        <>
          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" role="log" aria-label={`Plática con ${look.name}`}>
            {visible.length === 0 && (
              <div className="space-y-3 pt-2">
                <Bubble role="assistant">¡Hola! Soy {look.name}. Te ayudo con tu logo, tus productos y fotos, la frase de tu tienda y revisar tus pedidos. ¿Qué hacemos?</Bubble>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="rounded-full border-2 border-[var(--border-strong)] px-3 py-1.5 text-sm font-bold text-[var(--text)] transition-[border-color,background-color] duration-150 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {visible.map((m, i) => {
              if (m.kind === "proposal") return <Proposal key={m.id} msg={m} onDecide={(ok) => decide(m, ok)} disabled={busy} />;
              if (m.kind === "upload") return <UploadCard key={m.id} msg={m} onDone={(r) => uploaded(m, r)} onSkip={() => skipUpload(m)} />;
              if (m.kind === "product-form") return <ProductFormCard key={m.id} msg={m} onCreated={(p) => productCreated(m, p)} />;
              if (m.kind === "slogans") return <SloganCard key={m.id} msg={m} onPick={pickSlogan} saving={sloganSaving} />;
              if (m.kind === "picker") return m.state === "pending" ? <PhotoPicker key={m.id} onPick={(t) => pickFrom(m, t)} onClose={() => closePicker(m)} /> : null;
              if (m.kind === "quota") return <QuotaNotice key={m.id} msg={m} />;
              // Las opciones de frase del último mensaje de Tapi se tocan en vez de escribir "la 2".
              const options = m.role === "assistant" && i === visible.length - 1 && !busy ? sloganOptions(m.content || "", [...messages].reverse().find((x) => x.role === "user")?.content || "") : [];
              return (
                <div key={m.id} className="space-y-2">
                  <Bubble role={m.role} error={m.kind === "error"}>{plain(m.content)}</Bubble>
                  {options.length > 0 && (
                    <div className="flex flex-col items-start gap-2">
                      {options.map((o) => (
                        <button
                          key={o}
                          type="button"
                          disabled={Boolean(sloganSaving)}
                          onClick={() => pickSlogan(o)}
                          className="inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-[var(--accent)] px-3 py-2 text-left text-sm font-bold text-[var(--text)] transition-[background-color,scale] duration-150 hover:bg-[var(--accent-soft)] active:scale-[0.98] disabled:opacity-60"
                        >
                          {sloganSaving === o ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : <Check className="size-4 shrink-0 text-[var(--accent)]" strokeWidth={2.5} aria-hidden="true" />}
                          Usar «{o}»
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {thinking && (
              <div className="flex gap-1 px-2 py-1" aria-hidden="true">
                <span className="tapi-dot size-2 rounded-full bg-[var(--muted)]" />
                <span className="tapi-dot size-2 rounded-full bg-[var(--muted)]" />
                <span className="tapi-dot size-2 rounded-full bg-[var(--muted)]" />
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => { e.preventDefault(); send(); }}
            className="shrink-0 border-t-2 border-[var(--border)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
              {QUICK.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => quick(key)}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-[var(--border-strong)] px-3 text-sm font-bold text-[var(--text)] transition-[border-color,background-color,scale] duration-150 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] active:scale-[0.96] disabled:opacity-50"
                >
                  <Icon className="size-4" strokeWidth={2} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <label htmlFor="tapi-input" className="sr-only">Escríbele a {look.name}</label>
              <textarea
                id="tapi-input"
                ref={inputRef}
                name="message"
                rows={1}
                maxLength={1000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={`Escríbele a ${look.name}…`}
                className="input max-h-32 min-h-11 flex-1 resize-none py-2.5 text-base"
              />
              <Button type="submit" size="icon" disabled={busy || !draft.trim()} aria-label="Enviar"><ArrowUp aria-hidden="true" /></Button>
            </div>
          </form>
        </>
      )}
    </div>
  );

  if (desktop) {
    return (
      <aside
        className="tapi-panel-in fixed inset-y-0 right-0 z-40 border-l-2 border-[var(--border)] shadow-[var(--shadow)] print:hidden"
        style={{ width }}
        aria-label={`${look.name}, tu ayudante`}
      >
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Cambiar el ancho de la ventana"
          aria-valuenow={width}
          aria-valuemin={MIN_W}
          aria-valuemax={760}
          tabIndex={0}
          onPointerDown={startResize}
          onKeyDown={resizeKey}
          className="group absolute inset-y-0 -left-1.5 z-10 flex w-3 cursor-col-resize items-center justify-center focus-visible:outline-none"
        >
          <span className="h-12 w-1.5 rounded-full bg-[var(--border-strong)] transition-[background-color,height] duration-150 group-hover:h-20 group-hover:bg-[var(--accent)] group-focus-visible:h-20 group-focus-visible:bg-[var(--accent)]" />
        </div>
        {panel}
      </aside>
    );
  }

  return (
    <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label={`${look.name}, tu ayudante`}>
      <div className="anim-overlay absolute inset-0 bg-[rgb(28_25_23/0.6)]" data-state="open" onClick={onClose} aria-hidden="true" />
      <div className="sheet-bottom absolute inset-x-0 bottom-0 h-[88dvh] overflow-hidden rounded-t-3xl border-t-2 border-[var(--border)]" data-state="open">
        {panel}
      </div>
    </div>
  );
}

const uploadMsg = ({ target, productId, label }) => ({
  id: uid(), role: "assistant", kind: "upload", target, productId: productId || null,
  label: target === "logo" ? "Logo de tu tienda" : `Foto de ${label}`, state: "pending",
});

// Tarjeta para subir una foto (producto o logo) sin salir del chat. En el celular abre la cámara
// o la galería. Usa el mismo guardado que el panel (recorte, formato y límite de 2 fotos).
function UploadCard({ msg, onDone, onSkip }) {
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const inputId = `tapi-up-${msg.id}`;

  const pick = async (event) => {
    const raw = event.target.files?.[0];
    event.target.value = "";
    if (!raw) return;
    setState("uploading");
    setError("");
    try {
      const file = await prepareImageFile(raw);
      const form = new FormData();
      form.append("target", msg.target);
      if (msg.productId) form.append("productId", msg.productId);
      form.append("image", file);
      const res = await fetch("/api/assistant/upload", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo subir la foto");
      setState("idle");
      onDone(data);
    } catch (e) {
      setState("idle");
      setError(e.message || "No se pudo subir la foto");
    }
  };

  if (msg.state === "done") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-2 pr-3">
        {msg.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={uploadUrl(thumbPath(msg.url))} alt="" className="size-12 rounded-xl object-cover outline outline-1 -outline-offset-1 outline-[rgb(0_0_0/0.1)]" />
        )}
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{msg.label}</p>
        <Check className="size-4 shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-label="Subida" />
      </div>
    );
  }

  if (msg.state === "skipped") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--border)] p-2 pl-3 pr-3 text-[var(--muted)]">
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{msg.label}</p>
        <span className="text-xs font-bold">{msg.target === "logo" ? "Sin logo por ahora" : "Para después"}</span>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--card)] p-3">
      <p className="text-sm font-extrabold">{msg.label}</p>
      <div className="flex flex-wrap items-center gap-2">
      <input id={inputId} type="file" accept="image/*" className="sr-only" onChange={pick} disabled={state === "uploading"} />
      <label
        htmlFor={inputId}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-extrabold text-[var(--accent-fg)] transition-[scale,opacity] duration-150 active:scale-[0.96] ${state === "uploading" ? "pointer-events-none opacity-70" : ""}`}
      >
        {state === "uploading"
          ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />Subiendo…</>
          : <><Camera className="size-4" strokeWidth={2} aria-hidden="true" />{msg.target === "logo" ? "Subir logo" : "Subir foto"}</>}
      </label>
      {state !== "uploading" && (
        <button type="button" onClick={onSkip} className="min-h-11 rounded-full px-3 text-sm font-bold text-[var(--muted)] transition-[scale,color] duration-150 hover:text-[var(--text)] active:scale-[0.96]">
          {msg.target === "logo" ? "No tengo" : "Después"}
        </button>
      )}
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[var(--danger)]">{error}</p>}
    </div>
  );
}

// Tres frases según lo que vende (consulta corta y aparte al modelo), "Otras" o escribir la suya.
function SloganCard({ msg, onPick, saving }) {
  const [frases, setFrases] = useState(null);
  const [seen, setSeen] = useState([]);
  const [error, setError] = useState("");
  const [own, setOwn] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (avoid = []) => {
    setLoading(true);
    setError("");
    try {
      const q = avoid.length ? `?otras=${encodeURIComponent(avoid.join("|"))}` : "";
      const res = await fetch(`/api/assistant/slogans${q}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No pude pensar frases");
      setFrases(data.frases);
      setSeen((s) => [...s, ...data.frases].slice(-9));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (msg.state === "pending") load(); }, [msg.state, load]);

  if (msg.state === "done") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-3">
        <p className="min-w-0 flex-1 text-sm font-bold">«{msg.chosen}»</p>
        <Check className="size-4 shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-label="Guardada" />
      </div>
    );
  }

  const option = "inline-flex min-h-11 w-full items-center gap-2 rounded-2xl border-2 border-[var(--accent)] px-3 py-2 text-left text-sm font-bold text-[var(--text)] transition-[background-color,scale] duration-150 hover:bg-[var(--accent-soft)] active:scale-[0.98] disabled:opacity-60";
  return (
    <div className="space-y-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--card)] p-3">
      {loading && <p className="text-sm text-[var(--muted)]"><Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />Pensando frases…</p>}
      {error && <p role="alert" className="text-sm font-bold text-[var(--danger)]">{error}</p>}
      {!loading && frases?.map((f) => (
        <button key={f} type="button" className={option} disabled={Boolean(saving)} onClick={() => onPick(f)}>
          {saving === f ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : <Check className="size-4 shrink-0 text-[var(--accent)]" strokeWidth={2.5} aria-hidden="true" />}
          {f}
        </button>
      ))}
      {!loading && (
        <button type="button" onClick={() => load(seen)} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-[var(--muted)] transition-colors duration-150 hover:text-[var(--text)]">
          <RotateCcw className="size-4" aria-hidden="true" />{error ? "Intentar de nuevo" : "Otras frases"}
        </button>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (own.trim()) onPick(own.trim()); }} className="flex gap-2">
        <label htmlFor={`own-${msg.id}`} className="sr-only">Escribe tu frase</label>
        <Input id={`own-${msg.id}`} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="O escribe la tuya" maxLength={120} autoComplete="off" />
        <Button type="submit" variant="outline" disabled={!own.trim() || Boolean(saving)}>Usar</Button>
      </form>
    </div>
  );
}

// Tarjeta para crear un producto sin pasar por el modelo: nombre y precio, y listo.
function ProductFormCard({ msg, onCreated }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (msg.state === "done") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-3">
        <p className="min-w-0 flex-1 truncate text-sm font-bold">{msg.product.name} · ${Number(msg.product.price).toLocaleString("es-MX")}</p>
        <Check className="size-4 shrink-0 text-[var(--success)]" strokeWidth={2.5} aria-label="Creado" />
      </div>
    );
  }

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/assistant/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_product", name, price, requestId: msg.requestId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo crear el producto");
      onCreated(data.product);
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--card)] p-3">
      <div className="space-y-1.5">
        <Label htmlFor={`tp-name-${msg.id}`}>Nombre</Label>
        <Input id={`tp-name-${msg.id}`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Pastel de chocolate" maxLength={120} autoComplete="off" required autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`tp-price-${msg.id}`}>Precio</Label>
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-[var(--muted)]">$</span>
          <Input id={`tp-price-${msg.id}`} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" inputMode="decimal" className="pl-7 tabular-nums" required />
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[var(--danger)]">{error}</p>}
      <Button type="submit" disabled={saving || !name.trim() || !price.trim()} className="gap-2">
        {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}Crear producto
      </Button>
    </form>
  );
}

// Lista de "Subir foto": el logo y los productos (los que no tienen foto, primero).
function PhotoPicker({ onPick, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/assistant/upload")
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "No se pudo cargar");
        if (alive) setData(body);
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);

  const products = data ? [...data.products].sort((a, b) => (a.photos > 0) - (b.photos > 0)) : [];
  const row = "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm font-bold transition-colors duration-150 hover:bg-[var(--bg)] disabled:pointer-events-none disabled:opacity-50";

  return (
    <div className="max-h-72 overflow-y-auto rounded-2xl border-2 border-[var(--border)] bg-[var(--card)] p-1.5">
      <div className="flex items-center justify-between px-2 pb-1 pt-0.5">
        <p className="text-xs font-extrabold text-[var(--muted)]">¿Qué foto quieres subir?</p>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-8 place-items-center rounded-full text-[var(--muted)] hover:text-[var(--text)]">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      {error && <p role="alert" className="px-3 py-2 text-sm font-bold text-[var(--danger)]">{error}</p>}
      {!data && !error && <p className="px-3 py-2 text-sm text-[var(--muted)]"><Loader2 className="mr-2 inline size-4 animate-spin" aria-hidden="true" />Cargando…</p>}
      {data && (
        <ul>
          <li>
            <button type="button" className={row} onClick={() => onPick({ target: "logo" })}>
              <span>Logo de tu tienda</span>
              <span className="text-xs font-bold text-[var(--muted)]">{data.hasLogo ? "Cambiar" : "Sin logo"}</span>
            </button>
          </li>
          {products.map((p) => (
            <li key={p.id}>
              <button type="button" className={row} disabled={p.photos >= 2} onClick={() => onPick({ target: "product", productId: p.id, label: p.name })}>
                <span className="min-w-0 truncate">{p.name}</span>
                <span className="shrink-0 text-xs font-bold text-[var(--muted)]">{p.photos === 0 ? "Sin foto" : p.photos === 1 ? "1 foto" : "2 fotos (máximo)"}</span>
              </button>
            </li>
          ))}
          {!products.length && <li className="px-3 py-2 text-sm text-[var(--muted)]">Aún no tienes productos. Dile a Tapi qué vendes y los creamos.</li>}
        </ul>
      )}
    </div>
  );
}

function Bubble({ role, error, children }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${
          error
            ? "bg-[var(--danger-soft)] font-bold text-[var(--danger)]"
            : mine
              ? "rounded-br-md bg-[var(--accent)] text-[var(--accent-fg)]"
              : "rounded-bl-md bg-[var(--card)] text-[var(--text)] border-2 border-[var(--border)]"
        }`}
      >
        {children}
      </p>
    </div>
  );
}

// Tarjeta de cambios: nada se hace sin el "Sí".
function Proposal({ msg, onDecide, disabled }) {
  const { state, lines, errors } = msg;
  return (
    <div className="rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--card)] p-3 space-y-2">
      <p className="text-sm font-extrabold">{lines.length > 1 ? `¿Hago estos ${lines.length} cambios?` : "¿Hago este cambio?"}</p>
      <ul className="space-y-1 text-sm">
        {lines.map((line) => (
          <li key={line} className="flex gap-2">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
      {state === "pending" && (
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={() => onDecide(false)} disabled={disabled}>No</Button>
          <Button size="sm" onClick={() => onDecide(true)} disabled={disabled}>{lines.length > 1 ? "Sí, hazlos" : "Sí, hazlo"}</Button>
        </div>
      )}
      {state === "working" && <p className="text-sm text-[var(--muted)]">Haciéndolo…</p>}
      {state === "done" && <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--success)]"><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />Hecho</p>}
      {state === "declined" && <p className="text-sm text-[var(--muted)]">No se hizo.</p>}
      {state === "error" && (
        <div role="alert" className="text-sm font-bold text-[var(--danger)]">
          {(errors || ["No se pudo hacer."]).map((e) => <p key={e}>{e}</p>)}
        </div>
      )}
    </div>
  );
}

// Personalizar a Tapi: nombre, color y ropita, con vista previa.
function LookEditor({ look, onCancel, onSave }) {
  const [name, setName] = useState(look.name);
  const [color, setColor] = useState(look.color);
  const [outfit, setOutfit] = useState(look.outfit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState(null);
  const [initialNotes, setInitialNotes] = useState("");

  useEffect(() => {
    fetch("/api/assistant/settings").then((r) => (r.ok ? r.json() : null)).then((d) => {
      setNotes(d?.notes || "");
      setInitialNotes(d?.notes || "");
    }).catch(() => setNotes(""));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (notes !== null && notes !== initialNotes) {
        const res = await fetch("/api/assistant/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes }) });
        if (!res.ok) throw new Error();
      }
      await onSave({ name, color, outfit });
    } catch {
      setError("No se pudo guardar. Intenta de nuevo.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
      <div className="flex justify-center">
        <TapiAvatar color={color} outfit={outfit} motion="loop" eager className="size-36 anim-pop-in" key={`${color}-${outfit}`} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="tapi-name" className="text-[var(--text)]">Nombre</Label>
        <Input id="tapi-name" name="name" autoComplete="off" maxLength={TAPI_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tapi…" />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-[var(--text)]">Color</legend>
        <div className="flex flex-wrap gap-3">
          {Object.entries(TAPI_COLORS).map(([key, c]) => (
            <label key={key} className="cursor-pointer" title={c.label}>
              <input type="radio" name="tapi-color" value={key} checked={color === key} onChange={() => setColor(key)} className="peer sr-only" />
              <span className="flex size-11 items-center justify-center rounded-full border-2 border-[var(--border-strong)] transition-[box-shadow] duration-150 peer-checked:shadow-[0_0_0_3px_var(--surface),0_0_0_5px_var(--accent)] peer-focus-visible:shadow-[0_0_0_3px_var(--surface),0_0_0_5px_var(--accent)]">
                <TapiAvatar color={key} outfit={outfit} className="size-10" />
              </span>
              <span className="sr-only">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-bold text-[var(--text)]">Ropita</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(TAPI_OUTFITS).map(([key, label]) => (
            <label key={key} className="cursor-pointer">
              <input type="radio" name="tapi-outfit" value={key} checked={outfit === key} onChange={() => setOutfit(key)} className="peer sr-only" />
              <span className="inline-flex min-h-11 items-center gap-2 rounded-2xl border-2 border-[var(--border-strong)] px-3 text-sm font-bold transition-[border-color,background-color] duration-150 peer-checked:border-[var(--accent)] peer-checked:bg-[var(--accent-soft)] peer-checked:text-[var(--accent-text)] peer-focus-visible:border-[var(--accent)]">
                <TapiAvatar color={color} outfit={key} className="size-9" />
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="tapi-notes" className="text-[var(--text)]">Lo que sabe de tu tienda</Label>
        <textarea
          id="tapi-notes"
          name="notes"
          rows={3}
          maxLength={600}
          value={notes ?? ""}
          disabled={notes === null}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Aún nada. Lo aprende cuando le platicas de tu negocio."
          className="input min-h-20 w-full resize-y py-2.5 text-base"
        />
        <p className="text-xs text-[var(--muted)]">Una idea por renglón. Puedes corregirlo o borrarlo.</p>
      </div>
      {error && <p role="alert" className="text-sm font-bold text-[var(--danger)]">{error}</p>}
      <div className="flex justify-end gap-2 pb-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
      </div>
    </form>
  );
}

// "lunes 29 de diciembre" a partir de YYYY-MM-DD.
function resetDay(ymd) {
  if (!ymd) return "el lunes";
  const d = new Date(`${ymd}T12:00:00Z`);
  return `el ${d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}`;
}

// Límite semanal de mensajes con Tapi: aviso cuando quedan pocos y tarjeta cuando se acaban.
function QuotaNotice({ msg }) {
  if (msg.state === "low") {
    return (
      <p className="m-0 rounded-xl bg-[var(--surface-strong)] px-3 py-2 text-xs font-bold text-[var(--muted)]">
        {msg.remaining === 0 ? "Este fue tu último mensaje con Tapi de esta semana." : `Te ${msg.remaining === 1 ? "queda 1 mensaje" : `quedan ${msg.remaining} mensajes`} con Tapi esta semana.`} Se renuevan {resetDay(msg.resetsOn)}.
      </p>
    );
  }
  const free = msg.plan === "free";
  return (
    <div className="space-y-2.5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3.5">
      <p className="m-0 text-sm font-extrabold text-[var(--text)]">Ya usaste tus {msg.limit} mensajes con Tapi de esta semana</p>
      <p className="m-0 text-sm text-[var(--text)]">
        Se renuevan {resetDay(msg.resetsOn)}. Mientras, puedes seguir editando tu tienda desde el panel como siempre.
        {free ? ` Con el Plan ${PLANS.go.label} tienes hasta ${PLANS.go.tapiWeekly} mensajes a la semana, además de productos sin límite.` : ""}
      </p>
      {free && (
        <Button asChild size="sm">
          <a href="/planes" target="_blank" rel="noopener noreferrer">Ver el Plan Go</a>
        </Button>
      )}
    </div>
  );
}
