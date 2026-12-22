"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/app/components/ui/card";
import { Button } from "@/app/components/ui/button";

export default function LoginLinkClient({ token }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(!token);

  const enter = async () => {
    setLoading(true);
    const result = await signIn("login-link", { redirect: false, token });
    if (!result?.ok) {
      setFailed(true);
      setLoading(false);
      return;
    }
    const session = await getSession();
    router.replace(session?.user?.role === "admin" ? "/admin" : "/dashboard");
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[var(--bg)]">
      <Card className="w-full max-w-sm border-[var(--border)] bg-[var(--surface)]">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[var(--text)]">{failed ? "Este enlace ya no sirve" : "Entra a tu tienda"}</CardTitle>
          <p className="text-sm text-[var(--muted)] mt-1">
            {failed ? "Ya se usó o venció (duran 15 minutos). Pide uno nuevo." : "Da clic para entrar sin contraseña."}
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {failed ? (
            <Link href="/login" className="block"><Button className="w-full">Ir a iniciar sesión</Button></Link>
          ) : (
            <Button className="w-full" onClick={enter} disabled={loading}>{loading ? "Entrando…" : "Entrar"}</Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
