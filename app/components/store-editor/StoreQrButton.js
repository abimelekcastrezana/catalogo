'use client';

import { useEffect, useState } from 'react';
import { OPEN_QR_EVENT } from '@/app/lib/editor-events';
import * as Dialog from '@radix-ui/react-dialog';
import { QrCode, X, Copy, Download, Check } from 'lucide-react';
import { iconActionClass } from '@/app/components/iconActionClass';
import { Button } from '@/app/components/ui/button';

const SIZE = 1024; // ancho del PNG
const MARGIN = 80;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Genera el PNG (Blob): QR nivel H + logo al centro + link debajo.
async function buildQrBlob({ url, label, logoSrc }) {
  const QRCode = (await import('qrcode')).default;
  const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
  const count = qr.modules.size;
  const data = qr.modules.data;

  const qrSize = SIZE - MARGIN * 2;
  const cell = qrSize / count;
  const textH = 120;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE + textH - MARGIN / 2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#111111';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (data[r * count + c]) {
        ctx.fillRect(
          Math.floor(MARGIN + c * cell),
          Math.floor(MARGIN + r * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }

  if (logoSrc) {
    try {
      const img = await loadImage(logoSrc);
      const box = qrSize * 0.22; // ~5% del área: seguro con nivel H
      const cx = SIZE / 2;
      const cy = MARGIN + qrSize / 2;
      const pad = box * 0.12;
      const total = box + pad * 2;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, cx - total / 2, cy - total / 2, total, total, total * 0.22);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#e5e5e5';
      ctx.stroke();
      ctx.save();
      roundRect(ctx, cx - box / 2, cy - box / 2, box, box, box * 0.16);
      ctx.clip();
      const scale = Math.min(box / img.width, box / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
      ctx.restore();
    } catch {
      // sin logo si falla la carga
    }
  }

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let font = 44;
  do {
    ctx.font = `600 ${font}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    font -= 2;
  } while (ctx.measureText(label).width > SIZE - MARGIN * 2 && font > 18);
  ctx.fillText(label, SIZE / 2, MARGIN + qrSize + (textH - MARGIN / 2 - 10) / 2 + 10);

  // Si el canvas quedó "tainted" (logo externo sin CORS), toBlob lanza: se reintenta sin logo.
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png');
    } catch (e) {
      reject(e);
    }
  });
}

export default function StoreQrButton({ url, label, logoSrc, slug }) {
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [blob, setBlob] = useState(null);
  const [status, setStatus] = useState(''); // mensaje breve
  const [copied, setCopied] = useState(false);

  async function generate() {
    try {
      let b;
      try {
        b = await buildQrBlob({ url, label, logoSrc });
      } catch {
        b = await buildQrBlob({ url, label, logoSrc: null });
      }
      setBlob(b);
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(b);
      });
    } catch {
      setStatus('No se pudo generar el QR.');
    }
  }

  // Los primeros pasos ("Comparte tu tienda") y Tapi abren este mismo diálogo.
  useEffect(() => {
    const openFromOutside = () => onOpenChange(true);
    window.addEventListener(OPEN_QR_EVENT, openFromOutside);
    return () => window.removeEventListener(OPEN_QR_EVENT, openFromOutside);
  });

  function onOpenChange(next) {
    setOpen(next);
    setStatus('');
    setCopied(false);
    if (next) generate();
    else {
      setPreviewUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return null;
      });
      setBlob(null);
    }
  }

  function download() {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qr-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function copy() {
    if (!blob) return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('unsupported');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(true);
      setStatus('QR copiado');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      download();
      setStatus('Tu navegador no permite copiar imágenes; se descargó el PNG.');
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label="QR de la tienda"
          title="QR de la tienda"
          className={iconActionClass}
        >
          <QrCode aria-hidden="true" />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="anim-overlay fixed inset-0 z-50 bg-[rgb(28_25_23/0.6)]" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-2xl border-2 border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl max-h-[90vh] overflow-y-auto"
          aria-describedby={undefined}
        >
          <Dialog.Title className="text-lg font-semibold text-[var(--text)] pr-10">QR de la tienda</Dialog.Title>
          <Dialog.Close
            aria-label="Cerrar"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring,currentColor)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Dialog.Close>

          <div className="flex min-h-48 items-center justify-center rounded-xl bg-white p-2">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={`Código QR de ${label}`} className="w-full h-auto" />
            ) : (
              <span className="text-sm text-neutral-500">Generando…</span>
            )}
          </div>

          <div className="flex gap-2">
            <Button type="button" onClick={copy} disabled={!blob} className="flex-1 gap-2">
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              Copiar
            </Button>
            <Button type="button" variant="outline" onClick={download} disabled={!blob} className="flex-1 gap-2">
              <Download aria-hidden="true" />
              Descargar
            </Button>
          </div>
          <p role="status" aria-live="polite" className="min-h-5 text-center text-sm text-[var(--muted)]">
            {status}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
