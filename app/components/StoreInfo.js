import { MapPin, Clock, Camera, Globe, Info } from 'lucide-react';

export default function StoreInfo({ vendor }) {
  const { about, address, hours, instagram, facebook } = vendor;
  const hasAnything = about || address || hours || instagram || facebook;

  if (!hasAnything) {
    return (
      <section className="text-center py-16 text-[var(--muted)]">
        <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Info className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="m-0 font-extrabold text-[var(--text)]">Esta tienda aún no agrega su información</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      {about && <p className="m-0 whitespace-pre-line text-[var(--text)]">{about}</p>}

      {address && (
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
          <a
            className="text-[var(--text)] hover:underline"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {address}
          </a>
        </div>
      )}

      {hours && (
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
          <p className="m-0 whitespace-pre-line text-[var(--text)]">{hours}</p>
        </div>
      )}

      {(instagram || facebook) && (
        <div className="flex flex-wrap gap-4">
          {instagram && (
            <a className="inline-flex items-center gap-2 text-[var(--text)] hover:underline"
              href={`https://instagram.com/${instagram}`} target="_blank" rel="noopener noreferrer">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </a>
          )}
          {facebook && (
            <a className="inline-flex items-center gap-2 text-[var(--text)] hover:underline"
              href={`https://facebook.com/${facebook}`} target="_blank" rel="noopener noreferrer">
             <Globe className="h-5 w-5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}