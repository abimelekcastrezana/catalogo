"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Input } from "@/app/components/ui/input";
import { Button } from "@/app/components/ui/button";
import { Label } from "@/app/components/ui/label";

const MIN_PASSWORD = 8;

export default function RecoverClient({ token, tokenValid }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const post = async (url, body) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Algo salió mal, intenta de nuevo");
    return data;
  };

  const requestLink = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      await post("/api/auth/password/forgot", { email });
      setSent(true);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (password.length < MIN_PASSWORD) {
      setMessage(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const { email: accountEmail } = await post("/api/auth/password/reset", { token, password });
      const login = await signIn("credentials", { redirect: false, email: accountEmail, password });
      router.replace(login?.ok ? "/dashboard" : "/login");
    } catch (err) {
      setMessage(err.message);
      setLoading(false);
    }
  };

  const alert = message && (
    <p role="alert" className="text-sm font-bold text-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 rounded-xl">{message}</p>
  );

  let title = "Crea o recupera tu contraseña";
  let subtitle = "Te mandamos un enlace a tu correo para elegir una. Sin contraseña también puedes entrar con un código.";
  let content;

  if (token && tokenValid) {
    title = "Elige tu contraseña nueva";
    subtitle = "Al guardarla entras directo a tu tienda.";
    content = (
      <form onSubmit={savePassword} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-password" className="text-[var(--text)]">Contraseña nueva</Label>
          <Input id="new-password" name="password" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres…" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={MIN_PASSWORD} />
        </div>
        {alert}
        <Button type="submit" disabled={loading} className="w-full">{loading ? "Guardando…" : "Guardar y entrar"}</Button>
      </form>
    );
  } else if (token) {
    title = "Este enlace ya no sirve";
    subtitle = "Ya se usó o venció (duran 30 minutos). Pide uno nuevo.";
    content = <Link href="/login/recuperar" className="block"><Button className="w-full">Pedir otro enlace</Button></Link>;
  } else if (sent) {
    content = (
      <div className="space-y-4 text-center anim-pop-in" role="status">
        <MailCheck className="mx-auto size-10 text-[var(--accent-text)]" strokeWidth={1.5} aria-hidden="true" />
        <p className="text-[var(--text)]">
          Si <span className="font-bold break-all">{email}</span> tiene su correo confirmado en TiendaTap, ya te llegó el enlace.
        </p>
        <p className="text-sm text-[var(--muted)]">
          Si nunca confirmaste tu correo no podemos mandártelo: pídele a TiendaTap que te ayude por WhatsApp.
        </p>
      </div>
    );
  } else {
    content = (
      <form onSubmit={requestLink} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="recover-email" className="text-[var(--text)]">Correo</Label>
          <Input id="recover-email" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} placeholder="tu@correo.com…" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        {alert}
        <Button type="submit" disabled={loading} className="w-full">{loading ? "Mandando…" : "Mandarme el enlace"}</Button>
      </form>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)]">
      <Card className="w-full max-w-sm border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[var(--text)]">{title}</CardTitle>
          <p className="text-sm text-[var(--muted)] mt-1">{subtitle}</p>
        </CardHeader>
        <CardContent>
          {content}
          <p className="text-center text-sm text-[var(--muted)] mt-4">
            <Link href="/login" className="text-[var(--accent-text)] hover:underline font-bold">Volver a iniciar sesión</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
