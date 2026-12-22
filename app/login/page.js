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
  "Invalid email or password": "Correo o contraseña incorrectos.",
  "Email and password required": "Escribe tu correo y tu contraseña.",
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("password"); // 'password' | 'link'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [linkSent, setLinkSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const result = await signIn("credentials", { redirect: false, email, password });
      if (!result.ok) throw new Error(FRIENDLY[result.error] || result.error || "No se pudo entrar");
      const session = await getSession();
      const destination = session?.user?.role === 'admin' ? '/admin' : '/dashboard';
      router.push(destination);
    } catch (err) {
      setMessage(err.message || "Error en login. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const handleLink = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/auth/login-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo mandar el enlace");
      setLinkSent(true);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setMessage("");
    setLinkSent(false);
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)]">
      <Card className="w-full max-w-sm border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[var(--text)]">Iniciar sesión</CardTitle>
          <p className="text-sm text-[var(--muted)] mt-1">
            {mode === "password" ? "Accede a tu panel de tienda" : "Te mandamos un enlace para entrar sin contraseña"}
          </p>
        </CardHeader>
        <CardContent>
          {mode === "link" && linkSent ? (
            <div className="space-y-4 text-center anim-pop-in" role="status">
              <MailCheck className="mx-auto size-10 text-[var(--accent-text)]" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-[var(--text)]">
                Si <span className="font-bold break-all">{email}</span> tiene su correo confirmado en TiendaTap, ya te llegó un enlace. Vence en 15 minutos.
              </p>
              <p className="text-sm text-[var(--muted)]">
                ¿No llega? Revisa spam. Si nunca confirmaste tu correo, entra con tu contraseña y confírmalo desde tu panel.
              </p>
              <Button variant="ghost" className="w-full" onClick={() => switchMode("password")}>Entrar con contraseña</Button>
            </div>
          ) : (
            <form onSubmit={mode === "password" ? handleLogin : handleLink} className="space-y-4">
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
                    <Link href="/login/recuperar" className="text-xs font-bold text-[var(--accent-text)] hover:underline">¿La olvidaste?</Link>
                  </div>
                  <Input
                    id="password" name="password" autoComplete="current-password" type="password"
                    placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required
                  />
                </div>
              )}
              {message && (
                <p role="alert" className="text-sm font-bold text-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 rounded-xl">{message}</p>
              )}
              <Button type="submit" disabled={loading} className="w-full">
                {mode === "password" ? (loading ? "Entrando…" : "Entrar") : (loading ? "Mandando…" : "Mandarme el enlace")}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode(mode === "password" ? "link" : "password")}>
                {mode === "password" ? "Entrar con un enlace a mi correo" : "Entrar con contraseña"}
              </Button>
            </form>
          )}
          <p className="text-center text-sm text-[var(--muted)] mt-4">
            ¿No tienes cuenta?{" "}
            <Link href="/register" className="text-[var(--accent-text)] hover:underline font-bold">
              Regístrate
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
