"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { Label } from "@/app/components/ui/label";

const FRIENDLY = {
  "Invalid email or password": "Correo o contraseña incorrectos. Si te registraste sin contraseña, entra con un código.",
  "Email and password required": "Escribe tu correo y tu contraseña.",
};

// Iniciar sesión: lo principal es un código de 6 números al correo; la contraseña sigue como opción
// para quien ya tiene una (y el enlace al correo de antes sigue funcionando desde /login/enlace).
export default function LoginClient({ whatsappPhone }) {
  const router = useRouter();
  const [mode, setMode] = useState("code"); // 'code' | 'password'
  const [step, setStep] = useState("email"); // código: 'email' | 'code'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState({ text: "", tone: "error" });
  const [loading, setLoading] = useState(false);

  const fail = (text) => setMessage({ text, tone: "error" });
  const goToPanel = async () => {
    const session = await getSession();
    router.push(session?.user?.role === "admin" ? "/admin" : "/dashboard");
  };

  const sendCode = async (event) => {
    event?.preventDefault();
    setLoading(true);
    setMessage({ text: "" });
    try {
      const res = await fetch("/api/auth/login-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo mandar el código");
      if (step === "code") setMessage({ text: "Te mandamos un código nuevo.", tone: "ok" });
      setStep("code");
      setCode("");
    } catch (err) {
      fail(err.message);
    } finally {
      setLoading(false);
    }
  };

  const enterWithCode = async (event) => {
    event.preventDefault();
    if (code.length !== 6) { fail("El código tiene 6 números."); return; }
    setLoading(true);
    setMessage({ text: "" });
    try {
      const result = await signIn("email-code", { redirect: false, email, otp: code });
      if (!result?.ok) throw new Error(result?.error || "No se pudo entrar");
      await goToPanel();
    } catch (err) {
      fail(err.message);
      setLoading(false);
    }
  };

  const enterWithPassword = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage({ text: "" });
    try {
      const result = await signIn("credentials", { redirect: false, email, password });
      if (!result?.ok) throw new Error(FRIENDLY[result?.error] || result?.error || "No se pudo entrar");
      await goToPanel();
    } catch (err) {
      fail(err.message || "Error en login. Intenta de nuevo.");
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setStep("email");
    setCode("");
    setMessage({ text: "" });
  };

  const help = whatsappPhone
    ? `https://wa.me/${whatsappPhone}?text=${encodeURIComponent("Hola, no me llega el código para entrar a TiendaTap")}`
    : null;

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)]">
      <Card className="w-full max-w-sm border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[var(--text)]">Iniciar sesión</CardTitle>
          <p className="text-sm text-[var(--muted)] mt-1">
            {mode === "password" ? "Entra con tu correo y tu contraseña" : "Te mandamos un código a tu correo, sin contraseña"}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {mode === "code" && step === "code" ? (
            <form onSubmit={enterWithCode} className="space-y-4">
              <div className="flex flex-col items-center gap-2 text-center" role="status">
                <MailCheck className="size-9 text-[var(--accent-text)]" strokeWidth={1.5} aria-hidden="true" />
                <p className="m-0 text-sm text-[var(--text)]">
                  Si <span className="font-bold break-all">{email}</span> tiene cuenta en TiendaTap, ya te llegó un código. Vence en 15 minutos.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-code" className="text-[var(--text)]">Código de 6 números</Label>
                <Input
                  id="login-code" name="code" autoFocus
                  inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6}
                  placeholder="······" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="text-center text-2xl font-black tracking-[0.5em] tabular-nums"
                />
              </div>
              <Message message={message} />
              <Button type="submit" disabled={loading} className="w-full">{loading ? "Entrando…" : "Entrar"}</Button>
              <div className="flex flex-wrap justify-center gap-x-1 text-sm">
                <Button type="button" variant="ghost" size="sm" disabled={loading} onClick={sendCode}>Reenviar código</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => switchMode("code")}>Cambiar correo</Button>
              </div>
              <p className="m-0 text-center text-xs text-[var(--muted)]">
                ¿No llega? Revisa tu carpeta de spam o promociones.
                {help && (
                  <>
                    {" "}Si aun así no aparece,{" "}
                    <a href={help} target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--accent-text)] hover:underline">escríbenos por WhatsApp</a>.
                  </>
                )}
              </p>
            </form>
          ) : (
            <form onSubmit={mode === "password" ? enterWithPassword : sendCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-[var(--text)]">Correo</Label>
                <Input
                  id="email" name="email" autoComplete="email" spellCheck={false} type="email" inputMode="email"
                  placeholder="tu@correo.com…" value={email} onChange={(e) => setEmail(e.target.value)} required
                />
              </div>
              {mode === "password" && (
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <Label htmlFor="password" className="text-[var(--text)]">Contraseña</Label>
                    <Link href="/login/recuperar" className="text-xs font-bold text-[var(--accent-text)] hover:underline">¿La olvidaste o no tienes?</Link>
                  </div>
                  <Input
                    id="password" name="password" autoComplete="current-password" type="password"
                    placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required
                  />
                </div>
              )}
              <Message message={message} />
              <Button type="submit" disabled={loading} className="w-full">
                {mode === "password" ? (loading ? "Entrando…" : "Entrar") : (loading ? "Mandando…" : "Mandarme un código")}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode(mode === "password" ? "code" : "password")}>
                {mode === "password" ? "Entrar con un código a mi correo" : "Usar mi contraseña"}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-[var(--muted)]">
            ¿No tienes cuenta?{" "}
            <Link href="/register" className="text-[var(--accent-text)] hover:underline font-bold">Regístrate</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

function Message({ message }) {
  if (!message.text) return null;
  return (
    <p
      role={message.tone === "error" ? "alert" : "status"}
      className={message.tone === "error"
        ? "m-0 text-sm font-bold text-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 rounded-xl"
        : "m-0 text-sm font-bold text-[var(--success)] bg-[var(--success-soft)] px-3 py-2 rounded-xl"}
    >
      {message.text}
    </p>
  );
}
