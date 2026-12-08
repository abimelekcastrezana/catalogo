"use client";

import { useState } from 'react';
import ImageFileInput from '@/app/components/ImageFileInput';
import { Button } from '@/app/components/ui/button';

export default function UploadPhotoForm({ token }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError('');
    const body = new FormData();
    body.append('image', file);
    try {
      const res = await fetch(`/api/upload-link/${token}`, { method: 'POST', body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDone(data);
    } catch (err) {
      setError(err.message || 'No se pudo subir la foto.');
    }
    setBusy(false);
  };

  if (done) {
    return (
      <p role="status" className="m-0 font-bold">
        Foto guardada. Ya puedes cerrar esta página.
        {done.warning && <span className="block text-sm font-normal text-[var(--muted)]">{done.warning}</span>}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 max-w-lg">
      <div className="grid gap-1.5">
        <label htmlFor="image" className="text-sm font-medium">Foto</label>
        <ImageFileInput id="image" name="image" className="input" onChange={setFile} onBusyChange={setConverting} />
      </div>
      <Button type="submit" disabled={!file || busy || converting}>{busy ? 'Subiendo…' : 'Subir foto'}</Button>
      {error && <p role="alert" className="m-0 text-sm font-bold text-[var(--danger)]">{error}</p>}
    </form>
  );
}
