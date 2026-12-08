"use client";

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';

const when = (value) => (value ? new Date(value).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca');

function CopyBlock({ label, value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold">{label}</span>
        <Button type="button" variant="outline" size="sm" onClick={copy}>{copied ? 'Copiado' : 'Copiar'}</Button>
      </div>
      <pre className="m-0 overflow-x-auto rounded-xl border-2 border-[var(--border)] bg-[var(--surface-strong)] p-3 text-xs">{value}</pre>
    </div>
  );
}

// API keys para conectar un agente (Claude, Cursor, Muse). `admin`: keys que alcanzan todas las tiendas.
export default function ApiKeysCard({ mcpUrl, admin = false }) {
  const [keys, setKeys] = useState(null);
  const [name, setName] = useState('');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/account/api-keys', { cache: 'no-store' });
    if (res.ok) setKeys((await res.json()).keys);
    else setError('No se pudieron cargar las keys.');
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setSecret('');
    const res = await fetch('/api/account/api-keys', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setSecret(data.secret);
      setName('');
      await load();
    } else setError(data.error || 'No se pudo crear la key.');
    setBusy(false);
  };

  const revoke = async (key) => {
    if (!window.confirm(`¿Revocar "${key.name}"? El agente que la use dejará de funcionar.`)) return;
    setError('');
    const res = await fetch(`/api/account/api-keys/${key.id}/revoke`, { method: 'POST' });
    if (!res.ok) setError('No se pudo revocar la key.');
    await load();
  };

  const shown = secret || 'TU_API_KEY';
  const cursor = JSON.stringify({ mcpServers: { tiendatap: { url: mcpUrl, headers: { Authorization: `Bearer ${shown}` } } } }, null, 2);

  return (
    <Card className="border-[var(--border)] bg-[var(--surface)]">
      <CardHeader>
        <CardTitle className="text-xl">Agentes de IA</CardTitle>
        <p className="m-0 text-sm text-[var(--muted)]">
          {admin
            ? 'Una key de admin permite administrar TODAS las tiendas y ver los datos de sus clientes. Crea pocas y revisa su último uso.'
            : 'Conecta un asistente (Claude, Cursor, Muse) para que te ayude con tus pedidos, productos y tienda. No puede eliminar nada.'}
        </p>
        <p className="m-0 text-sm text-[var(--muted)]">
          Quien tenga la key puede hacer cambios y leer los pedidos (nombre, teléfono y dirección). Esos datos llegan al proveedor del asistente que uses.
        </p>
      </CardHeader>
      <CardContent className="grid gap-5">
        <form onSubmit={create} className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5 flex-1 min-w-[200px]">
            <label htmlFor="api-key-name" className="text-sm font-medium">Nombre de la key</label>
            <input id="api-key-name" name="name" className="input" maxLength={60} required autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Claude en mi laptop…" />
          </div>
          <Button type="submit" disabled={busy}>{busy ? 'Creando…' : 'Crear key'}</Button>
        </form>
        {error && <p role="alert" className="m-0 text-sm font-bold text-[var(--danger)]">{error}</p>}

        {secret && (
          <div className="grid gap-2 rounded-2xl border-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3" role="status">
            <p className="m-0 text-sm font-bold">Cópiala ahora: no se volverá a mostrar.</p>
            <CopyBlock label="API key" value={secret} />
          </div>
        )}

        {keys && keys.length > 0 && (
          <ul className="m-0 grid list-none gap-2 p-0">
            {keys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[var(--border)] p-3">
                <div className="min-w-0">
                  <p className="m-0 font-bold [overflow-wrap:anywhere]">{key.name}</p>
                  <p className="m-0 text-xs text-[var(--muted)] tabular-nums">
                    <code>{key.prefix}…</code> · creada {when(key.createdAt)} · último uso: {when(key.lastUsedAt)}
                  </p>
                </div>
                {key.revokedAt
                  ? <span className="text-sm font-bold text-[var(--muted)]">Revocada</span>
                  : <Button type="button" variant="dangerOutline" size="sm" onClick={() => revoke(key)}>Revocar</Button>}
              </li>
            ))}
          </ul>
        )}

        <details>
          <summary className="cursor-pointer font-bold">Cómo conectarlo</summary>
          <div className="mt-3 grid gap-4">
            <CopyBlock label="Claude Code (en la terminal)" value={`claude mcp add --transport http tiendatap ${mcpUrl} --header "Authorization: Bearer ${shown}"`} />
            <CopyBlock label="Cursor (~/.cursor/mcp.json)" value={cursor} />
            <CopyBlock label="Muse u otro con MCP: URL del servidor" value={mcpUrl} />
            <CopyBlock label="Muse u otro con MCP: encabezado" value={`Authorization: Bearer ${shown}`} />
            <p className="m-0 text-sm text-[var(--muted)]">
              Prueba pidiendo: «¿qué pedidos nuevos tengo?», «marca el pedido 12 como listo» o «sube el precio de X a $50».
            </p>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
