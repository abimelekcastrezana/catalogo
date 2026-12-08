"use client";

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';

const when = (value) => (value ? new Date(value).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca');

// Solo admin: keys activas de las tiendas, para revocarlas.
export default function VendorKeysCard() {
  const [keys, setKeys] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/api-keys', { cache: 'no-store' });
    if (res.ok) setKeys((await res.json()).keys);
    else setError('No se pudieron cargar las keys.');
  }, []);
  useEffect(() => { load(); }, [load]);

  const revoke = async (key) => {
    if (!window.confirm(`¿Revocar "${key.name}" de ${key.store}? El agente que la use dejará de funcionar.`)) return;
    setError('');
    const res = await fetch(`/api/account/api-keys/${key.id}/revoke`, { method: 'POST' });
    if (!res.ok) setError('No se pudo revocar la key.');
    await load();
  };

  return (
    <Card className="border-[var(--border)] bg-[var(--surface)]">
      <CardHeader>
        <CardTitle className="text-xl">Keys de las tiendas</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {error && <p role="alert" className="m-0 text-sm font-bold text-[var(--danger)]">{error}</p>}
        {keys && keys.length === 0 && <p className="m-0 text-sm text-[var(--muted)]">Ninguna tienda tiene keys activas.</p>}
        {keys && keys.length > 0 && (
          <ul className="m-0 grid list-none gap-2 p-0">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[var(--border)] p-3">
                <div className="min-w-0">
                  <p className="m-0 font-bold [overflow-wrap:anywhere]">{key.store} · {key.name}</p>
                  <p className="m-0 text-xs text-[var(--muted)] tabular-nums">
                    <code>{key.prefix}…</code> · creada {when(key.createdAt)} · último uso: {when(key.lastUsedAt)}
                  </p>
                </div>
                <Button type="button" variant="dangerOutline" size="sm" onClick={() => revoke(key)}>Revocar</Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
