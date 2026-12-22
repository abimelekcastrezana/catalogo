"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, MailWarning } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import TapiAvatar from "@/app/components/tapi/TapiAvatar";
import { emit, OPEN_TAPI_EVENT, TAPI_ENABLED_EVENT } from "@/app/lib/editor-events";

async function post(url, body, method = "POST") {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Algo salió mal");
  return data;
}

export default function AccountCardClient({ email, verified: initialVerified, assistantEnabled, assistantAvailable, look, stepsActive }) {
  const router = useRouter();
  const [verified, setVerified] = useState(initialVerified);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [enabled, setEnabled] = useState(assistantEnabled);
  const [message, setMessage] = useState({ tone: "", text: "" });
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    setMessage({ tone: "", text: "" });
    try { await fn(); } catch (err) { setMessage({ tone: "error", text: err.message }); } finally { setBusy(false); }
  };

  const sendCode = () => run(async () => {
    await post("/api/auth/verify-email/send");
    setCodeSent(true);
    setMessage({ tone: "ok", text: `Te mandamos un código a ${email}.` });
  });
  const confirm = (e) => { e.preventDefault(); run(async () => {
    await post("/api/auth/verify-email", { code });
    setVerified(true);
    setCodeSent(false);
    setMessage({ tone: "ok", text: "¡Listo! Tu correo quedó confirmado." });
  }); };
  const toggleTapi = () => run(async () => {
    const next = !enabled;
    await post("/api/assistant/settings", { enabled: next }, "PATCH");
    setEnabled(next);
    emit(TAPI_ENABLED_EVENT, { enabled: next });
    if (next) emit(OPEN_TAPI_EVENT, {});
  });
  const restartSteps = () => run(async () => {
    await post("/api/onboarding", { status: "manual_restart" });
    router.push("/dashboard");
    router.refresh();
  });

  return (
    <Card className="border-[var(--border)] bg-[var(--surface)]">
      <CardHeader>
        <CardTitle className="text-lg">Tu cuenta</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-3" aria-labelledby="acc-email">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="acc-email" className="font-bold">Correo</h3>
            {verified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--success)]">
                <BadgeCheck className="size-3.5" strokeWidth={2.5} aria-hidden="true" />Confirmado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--highlight-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--text)]">
                <MailWarning className="size-3.5" strokeWidth={2.5} aria-hidden="true" />Sin confirmar
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--muted)] break-all">{email}</p>
          {!verified && !codeSent && (
            <div className="space-y-2">
              <p className="text-sm text-[var(--muted)]">Confírmalo para poder entrar con un enlace a tu correo y recuperar tu contraseña si la olvidas.</p>
              <Button variant="outline" size="sm" onClick={sendCode} disabled={busy}>Confirmar mi correo</Button>
            </div>
          )}
          {!verified && codeSent && (
            <form onSubmit={confirm} className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="acc-code" className="text-sm">Código de 6 números</Label>
                <Input id="acc-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="w-40 text-center font-black tracking-[0.3em] tabular-nums" />
              </div>
              <Button type="submit" size="sm" disabled={busy || code.length !== 6}>Confirmar</Button>
              <Button type="button" variant="ghost" size="sm" onClick={sendCode} disabled={busy}>Reenviar</Button>
            </form>
          )}
        </section>

        {assistantAvailable && (
          <section className="space-y-3" aria-labelledby="acc-tapi">
            <div className="flex items-center gap-3">
              <TapiAvatar color={look.color} outfit={look.outfit} className="size-16 shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 id="acc-tapi" className="font-bold">Asistente {look.name}</h3>
                <p className="text-sm text-[var(--muted)]">{enabled ? "Aparece abajo a la derecha para ayudarte." : "Está oculto."}</p>
              </div>
              <Button variant="outline" size="sm" onClick={toggleTapi} disabled={busy} aria-pressed={enabled}>
                {enabled ? "Ocultar" : "Mostrar"}
              </Button>
            </div>
          </section>
        )}

        <section className="space-y-2" aria-labelledby="acc-steps">
          <h3 id="acc-steps" className="font-bold">Primeros pasos</h3>
          <p className="text-sm text-[var(--muted)]">{stepsActive ? "Tu lista de primeros pasos está en Productos." : "Vuelve a ver la lista de pasos para dejar tu tienda lista."}</p>
          {!stepsActive && <Button variant="ghost" size="sm" onClick={restartSteps} disabled={busy}>Ver primeros pasos</Button>}
        </section>

        {message.text && (
          <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm font-bold px-3 py-2 rounded-xl ${message.tone === "error" ? "text-[var(--danger)] bg-[var(--danger-soft)]" : "text-[var(--success)] bg-[var(--success-soft)]"}`}>
            {message.text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
