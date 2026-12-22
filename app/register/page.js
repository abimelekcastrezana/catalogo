"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Check, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { Label } from "@/app/components/ui/label";
import { CountrySelect, WhatsappField } from "@/app/components/CountryFields";
import { DEFAULT_COUNTRY, buildPhone } from "@/app/lib/countries";
import { slugify, SLUG_PATTERN } from "@/app/lib/slug";

const MIN_PASSWORD = 8;

// Los errores del servidor vienen como claves en inglés; aquí se dicen en español.
const FRIENDLY = {
  "Email already exists": "Ya hay una cuenta con ese correo. Inicia sesión o usa otro correo.",
  "Vendor slug already exists": "Esa dirección ya la usa otra tienda. Prueba con otra.",
  "Missing required fields": "Completa todos los campos.",
  "Correo inválido": "Revisa tu correo, parece que le falta algo.",
};

export default function RegisterPage() {
  const router = useRouter();
  const [vendorName, setVendorName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugState, setSlugState] = useState({ status: "idle" });
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [dialCountry, setDialCountry] = useState(DEFAULT_COUNTRY);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const slugInput = useRef(null);

  // La dirección sigue al nombre hasta que el usuario la cambia a mano.
  const effectiveSlug = slugTouched ? slug : slugify(vendorName);

  useEffect(() => {
    if (!effectiveSlug) { setSlugState({ status: "idle" }); return; }
    if (!SLUG_PATTERN.test(effectiveSlug)) { setSlugState({ status: "invalid" }); return; }
    setSlugState({ status: "checking" });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/slug?slug=${encodeURIComponent(effectiveSlug)}`, { signal: controller.signal });
        const data = await res.json();
        if (data.available) setSlugState({ status: "available" });
        else if (data.reason === "taken") setSlugState({ status: "taken", suggestion: data.suggestion });
        else setSlugState({ status: "invalid" });
      } catch {
        if (!controller.signal.aborted) setSlugState({ status: "idle" });
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [effectiveSlug]);

  useEffect(() => {
    if (editingSlug) slugInput.current?.focus();
  }, [editingSlug]);

  const applySuggestion = () => {
    setSlug(slugState.suggestion);
    setSlugTouched(true);
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    if (!effectiveSlug || !SLUG_PATTERN.test(effectiveSlug)) {
      setMessage("La dirección solo puede tener letras, números y guiones.");
      setEditingSlug(true);
      return;
    }
    if (slugState.status === "taken") {
      setMessage(FRIENDLY["Vendor slug already exists"]);
      setEditingSlug(true);
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setMessage(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const fullNumber = buildPhone(dialCountry, whatsappPhone);
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, vendorName, slug: effectiveSlug, country, whatsappPhone: fullNumber }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(FRIENDLY[data.error] || data.error || "Error de registro");

      const loginResult = await signIn("credentials", { redirect: false, email, password });
      if (loginResult?.ok) {
        router.push("/dashboard");
      } else {
        setMessage("Tu cuenta quedó creada, pero no pudimos entrar solos. Inicia sesión con tu correo.");
      }
    } catch (err) {
      setMessage(err.message || "Error al registrar, inténtalo de nuevo");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8 bg-[var(--bg)]">
      <Card className="w-full max-w-md border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[var(--text)]">Crea tu tienda</CardTitle>
          <p className="text-sm text-[var(--muted)] mt-1">
            Gratis y en un minuto. Empiezas con el plan Free;{" "}
            <Link href="/planes" className="text-[var(--accent-text)] hover:underline font-bold">ver planes</Link>.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRegister} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="reg-store" className="text-[var(--text)]">Nombre de tu negocio</Label>
              <Input id="reg-store" name="store" autoComplete="organization" placeholder="Dulce Tentación…" value={vendorName} onChange={(e) => setVendorName(e.target.value)} required />
              <SlugLine
                slug={effectiveSlug}
                state={slugState}
                editing={editingSlug}
                inputRef={slugInput}
                onEdit={() => { setSlug(effectiveSlug); setSlugTouched(true); setEditingSlug(true); }}
                onChange={(value) => { setSlug(value.toLowerCase().replace(/\s+/g, "-")); setSlugTouched(true); }}
                onDone={() => setEditingSlug(false)}
                onSuggestion={applySuggestion}
              />
            </div>
            <CountrySelect value={country} onChange={(code) => { setCountry(code); setDialCountry(code); }} />
            <WhatsappField dialCountry={dialCountry} onDialCountryChange={setDialCountry} number={whatsappPhone} onNumberChange={setWhatsappPhone} />
            <div className="space-y-2">
              <Label htmlFor="reg-email" className="text-[var(--text)]">Correo</Label>
              <Input id="reg-email" name="email" autoComplete="email" spellCheck={false} type="email" inputMode="email" placeholder="tu@correo.com…" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <p className="text-xs text-[var(--muted)]">Te mandaremos un código para confirmarlo.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-password" className="text-[var(--text)]">Contraseña</Label>
              <Input id="reg-password" name="password" autoComplete="new-password" type="password" placeholder="Mínimo 8 caracteres…" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={MIN_PASSWORD} />
            </div>

            {message && (
              <p role="alert" className="text-sm font-bold text-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 rounded-xl">{message}</p>
            )}
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Creando tu tienda…" : "Crear mi tienda"}
            </Button>
          </form>
          <p className="text-center text-xs text-[var(--muted)] mt-3">
            Al crear tu cuenta aceptas el{" "}
            <Link href="/privacidad" className="text-[var(--accent-text)] hover:underline font-bold">aviso de privacidad</Link>.
          </p>
          <p className="text-center text-sm text-[var(--muted)] mt-4">
            ¿Ya tienes cuenta?{" "}
            <Link href="/login" className="text-[var(--accent-text)] hover:underline font-bold">
              Inicia sesión
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

// "tiendatap.com/dulce-tentacion · Libre · Cambiar", o el campo para editarla.
function SlugLine({ slug, state, editing, inputRef, onEdit, onChange, onDone, onSuggestion }) {
  if (!slug && !editing) return null;
  const status = {
    checking: <span className="text-[var(--muted)]">Revisando…</span>,
    available: <span className="inline-flex items-center gap-1 font-bold text-[var(--success)]"><Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />Libre</span>,
    taken: <span className="font-bold text-[var(--danger)]">Ya está ocupada</span>,
    invalid: <span className="font-bold text-[var(--danger)]">Solo letras, números y guiones</span>,
    idle: null,
  }[state.status];

  return (
    <div className="space-y-1.5 text-xs" aria-live="polite">
      {editing ? (
        <div className="space-y-1">
          <Label htmlFor="reg-slug" className="text-[var(--text)] text-xs">Dirección de tu tienda</Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-[var(--muted)] shrink-0">tiendatap.com/</span>
            <Input
              id="reg-slug" name="slug" ref={inputRef} autoComplete="off" spellCheck={false} value={slug}
              onChange={(e) => onChange(e.target.value)} onBlur={onDone}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onDone(); } }}
              pattern="[A-Za-z0-9-]+" title="Solo letras, números y guiones"
            />
          </div>
        </div>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--muted)]">
          <span className="min-w-0 truncate">tiendatap.com/<span className="font-bold text-[var(--text)]">{slug}</span></span>
          {status}
          <button type="button" onClick={onEdit} className="hit relative inline-flex items-center gap-1 font-bold text-[var(--accent-text)]">
            <Pencil className="size-3" strokeWidth={2} aria-hidden="true" />Cambiar
          </button>
        </p>
      )}
      {editing && status && <p>{status}</p>}
      {state.status === "taken" && state.suggestion && (
        <p className="text-[var(--muted)]">
          ¿Qué tal{" "}
          <button type="button" onClick={onSuggestion} className="font-bold text-[var(--accent-text)] underline-offset-2 hover:underline">{state.suggestion}</button>?
        </p>
      )}
    </div>
  );
}
