"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { Label } from "@/app/components/ui/label";
import SignOutButton from "@/app/components/SignOutButton";
import TapiAvatar from "@/app/components/tapi/TapiAvatar";

const RESEND_SECONDS = 45;

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Algo salió mal, intenta de nuevo");
  return data;
}

// Pantalla de "confirma tu correo" para cuentas que se registraron solas. Tapi la presenta.
export default function VerifyEmailScreen({ email: initialEmail, storeName }) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState({ tone: "", text: "" });
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS); // el registro ya mandó el primero
  const [changing, setChanging] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const codeInput = useRef(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const confirm = async (event) => {
    event?.preventDefault();
    if (code.length !== 6) {
      setMessage({ tone: "error", text: "El código tiene 6 números." });
      return;
    }
    setLoading(true);
    setMessage({ tone: "", text: "" });
    try {
      await post("/api/auth/verify-email", { code });
      router.refresh();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
      setCode("");
      codeInput.current?.focus();
      setLoading(false);
    }
  };

  const resend = async () => {
    setMessage({ tone: "", text: "" });
    try {
      await post("/api/auth/verify-email/send");
      setCooldown(RESEND_SECONDS);
      setMessage({ tone: "ok", text: "Te mandamos un código nuevo." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
  };

  const changeEmail = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage({ tone: "", text: "" });
    try {
      const data = await post("/api/auth/verify-email/change", { email: newEmail });
      setEmail(data.email || newEmail);
      setChanging(false);
      setCooldown(RESEND_SECONDS);
      setMessage({ tone: "ok", text: "Listo, te mandamos el código a tu correo nuevo." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  };

  // Al completar los 6 números se confirma solo.
  const onCode = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !loading) setTimeout(() => codeInput.current?.form?.requestSubmit(), 0);
  };

  return (
    <main className="page-shell">
      <Card className="mx-auto max-w-md border-[var(--border)] bg-[var(--surface)]">
        <CardContent className="pt-6 space-y-5">
          <div className="flex flex-col items-center text-center gap-2">
            <TapiAvatar motion="breathe" eager className="size-28 anim-pop-in" />
            <h1 className="page-title">Confirma tu correo</h1>
            <p className="text-[var(--muted)]">
              ¡Hola! Soy Tapi. Antes de armar <span className="font-bold text-[var(--text)]">{storeName}</span>, escribe el código que te mandé a{" "}
              <span className="font-bold text-[var(--text)] break-all">{email}</span>.
            </p>
          </div>

          {changing ? (
            <form onSubmit={changeEmail} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="new-email" className="text-[var(--text)]">Correo correcto</Label>
                <Input id="new-email" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} placeholder="tu@correo.com…" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
              </div>
              <Button type="submit" disabled={loading} className="w-full">{loading ? "Guardando…" : "Mandar código ahí"}</Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setChanging(false)}>Cancelar</Button>
            </form>
          ) : (
            <form onSubmit={confirm} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="verify-code" className="text-[var(--text)]">Código de 6 números</Label>
                <Input
                  id="verify-code" name="code" ref={codeInput} autoFocus
                  inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
                  placeholder="······" value={code} onChange={(e) => onCode(e.target.value)}
                  className="text-center text-2xl font-black tracking-[0.5em] tabular-nums"
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">{loading ? "Revisando…" : "Confirmar"}</Button>
            </form>
          )}

          {message.text && (
            <p
              role={message.tone === "error" ? "alert" : "status"}
              className={message.tone === "error"
                ? "text-sm font-bold text-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 rounded-xl"
                : "text-sm font-bold text-[var(--success)] bg-[var(--success-soft)] px-3 py-2 rounded-xl"}
            >
              {message.text}
            </p>
          )}

          {!changing && (
            <div className="flex flex-col items-center gap-1 text-sm">
              <Button type="button" variant="ghost" size="sm" onClick={resend} disabled={cooldown > 0}>
                {cooldown > 0 ? <span className="tabular-nums">Reenviar código en {cooldown} s</span> : "Reenviar código"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => { setChanging(true); setMessage({ tone: "", text: "" }); }}>
                ¿Correo equivocado? Cámbialo
              </Button>
              <p className="text-xs text-[var(--muted)] text-center">¿No llega? Revisa la carpeta de spam o promociones.</p>
            </div>
          )}
          <div className="flex justify-center"><SignOutButton /></div>
        </CardContent>
      </Card>
    </main>
  );
}
