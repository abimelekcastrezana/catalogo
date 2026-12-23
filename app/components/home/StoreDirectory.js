'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Store, Search, ChevronDown, X, Package } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { locationLabel } from '@/app/lib/countries';
import { getBusinessType } from '@/app/lib/business-types';
import { thumbPath, uploadUrl } from '@/app/lib/images';

const imageSrc = (path) => (path?.startsWith('/') ? uploadUrl(thumbPath(path)) : path || null);

// Filtros como pestañas de texto, igual que las categorías de la tienda (CategoryFilterBar).
const CHIP =
  'inline-flex h-11 flex-shrink-0 items-center gap-1.5 border-b-2 bg-transparent px-2 text-sm whitespace-nowrap transition-colors duration-100 ease-out hover:text-[var(--accent-text)] active:text-[var(--accent-text)] focus-visible:outline-none focus-visible:text-[var(--accent-text)] focus-visible:ring-2 focus-visible:ring-ring';
const CHIP_ON = 'border-[var(--accent)] font-extrabold text-[var(--accent-text)]';
const CHIP_OFF = 'border-transparent font-bold text-[var(--muted)]';

function FilterSelect({ label, allLabel, value, options, onChange }) {
  return (
    <div className="relative flex-shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${CHIP} ${value ? CHIP_ON : CHIP_OFF} cursor-pointer appearance-none pr-7`}
      >
        <option value="">{allLabel}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-4 w-4 -translate-y-1/2" strokeWidth={2} aria-hidden="true" />
    </div>
  );
}

/* ── Tarjeta de tienda: portada con una foto de sus productos y su logo encima ── */
function VendorCard({ vendor }) {
  const logo = imageSrc(vendor.logoUrl);
  const cover = imageSrc(vendor.cover);
  const type = getBusinessType(vendor.businessType);
  const location = locationLabel(vendor);

  return (
    <Link
      href={`/${vendor.slug}`}
      className="group flex flex-col overflow-hidden rounded-3xl border-2 border-[var(--border)] bg-[var(--surface)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-[var(--brand-soft)] hover:shadow-card active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--surface-strong)]">
        {cover ? (
          <img src={cover} alt="" width={400} height={300} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : logo ? (
          // Sin fotos de producto: el logo completo (sin recortar) sobre la superficie.
          <img src={logo} alt="" width={400} height={300} loading="lazy" decoding="async" className="h-full w-full object-contain p-5" />
        ) : (
          <span className="flex h-full items-center justify-center">
            <Store className="h-12 w-12 text-[var(--muted)]" strokeWidth={1.5} aria-hidden="true" />
          </span>
        )}
        {!vendor.isOnline && (
          <span className="absolute left-2 top-2 rounded-full bg-[var(--card)] px-2.5 py-0.5 text-xs font-bold text-[var(--text)] shadow-card">
            Ausente por ahora
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {cover && logo && (
            <img src={logo} alt="" width={36} height={36} loading="lazy" decoding="async" className="img-outline h-9 w-9 flex-shrink-0 rounded-full object-cover" />
          )}
          <h3 className="m-0 min-w-0 truncate text-base font-extrabold leading-tight text-[var(--text)]">{vendor.name}</h3>
        </div>
        {vendor.slogan && (
          <p className="m-0 line-clamp-2 text-sm text-[var(--muted)]">{vendor.slogan}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs font-bold text-[var(--muted)]">
          {type && type.key !== 'otro' && <span className="text-[var(--accent-text)]">{type.label}</span>}
          {vendor.products > 0 && (
            <span className="flex items-center gap-1 tabular-nums">
              <Package className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              {vendor.products} producto{vendor.products !== 1 ? 's' : ''}
            </span>
          )}
          {location && (
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">{location}</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

/* ── Directorio: buscador, filtros (giro, estado, país) y tarjetas ── */
export default function StoreDirectory({ vendors, total, page, businessTypes, businessType, search, region, country, countries, states }) {
  const router = useRouter();
  const [query, setQuery] = useState(search || '');

  // Cambiar filtros reinicia la paginación y deja la vista en el directorio (#tiendas);
  // "Cargar más" sube ?page= sin moverse.
  const go = ({ q = search, r = region, c = country, g = businessType, p = 1 } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (g) params.set('giro', g);
    if (c) params.set('country', c);
    if (r) params.set('region', r);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    router.push(`/${qs ? `?${qs}` : ''}${p === 1 ? '#tiendas' : ''}`, { scroll: p === 1 });
  };

  const hasMore = vendors.length < total;
  const hasFilters = Boolean(search || region || country || businessType);
  const typeName = businessTypes.find((t) => t.key === businessType)?.label;
  const regionName = states.find((s) => s.toLowerCase() === region);
  const placeName = regionName || countries.find((c) => c.code === country)?.name;
  // Con tiendas en un solo país, el filtro de país no aporta.
  const showCountryFilter = countries.length > 1 || Boolean(country);

  const handleSubmit = (e) => {
    e.preventDefault();
    go({ q: query.trim() });
  };

  return (
    <section id="tiendas" aria-labelledby="tiendas-title" className="scroll-mt-20 space-y-4">
      <div className="space-y-1.5">
        <h2 id="tiendas-title" className="m-0 text-[1.75rem] font-extrabold leading-tight sm:text-4xl">Únete a los negocios que ya venden con TiendaTap</h2>
        <p className="m-0 text-[var(--muted)] sm:text-lg">Entra a sus tiendas y mira cómo se ven. Si quieres, haz tu pedido por WhatsApp.</p>
      </div>

      <form onSubmit={handleSubmit} role="search" className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            name="search"
            aria-label="Buscar tienda o giro"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busca tacos, pasteles, uñas…"
            autoComplete="off"
            spellCheck={false}
            className="input h-12 w-full"
            style={{ paddingLeft: '2.9rem' }}
          />
        </div>
        <Button type="submit" size="lg" className="flex-shrink-0">Buscar</Button>
      </form>

      <div aria-label="Filtros" role="group" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1.5 pt-0.5">
        {businessTypes.length > 0 && (
          <button type="button" aria-pressed={!businessType} onClick={() => go({ g: '' })} className={`${CHIP} ${!businessType ? CHIP_ON : CHIP_OFF}`}>
            Todas
          </button>
        )}
        {businessTypes.map((t) => {
          const active = t.key === businessType;
          return (
            <button key={t.key} type="button" aria-pressed={active} onClick={() => go({ g: active ? '' : t.key })} className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}>
              {t.label}
            </button>
          );
        })}
        {states.length > 0 && (
          <FilterSelect
            label="Filtrar por estado"
            allLabel="Todos los estados"
            value={region}
            options={states.map((s) => ({ value: s.toLowerCase(), label: s }))}
            onChange={(r) => go({ r })}
          />
        )}
        {showCountryFilter && (
          <FilterSelect
            label="Filtrar por país"
            allLabel="Todos los países"
            value={country}
            options={countries.map((c) => ({ value: c.code, label: c.name }))}
            onChange={(c) => go({ c, r: '' })}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="m-0 text-sm font-bold text-[var(--muted)] tabular-nums" aria-live="polite">
          {total} tienda{total !== 1 ? 's' : ''}
          {typeName ? ` de ${typeName.toLowerCase()}` : ''}
          {placeName ? ` en ${placeName}` : ''}
          {search ? ` para “${search}”` : ''}
        </p>
        {hasFilters && (
          <button
            type="button"
            onClick={() => { setQuery(''); router.push('/#tiendas'); }}
            className="hit inline-flex items-center gap-1 text-sm font-bold text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:underline"
          >
            <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Quitar filtros
          </button>
        )}
      </div>

      {vendors.length === 0 ? (
        <div className="py-12 text-center text-[var(--muted)]">
          <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Search className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <p className="m-0 font-extrabold text-[var(--text)]">No encontramos tiendas con esos filtros</p>
          <p className="m-0 mt-1 text-sm">Prueba con otra palabra o quita los filtros.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {vendors.map((vendor) => (
            <VendorCard key={vendor.id} vendor={vendor} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <p className="m-0 text-sm font-bold text-[var(--muted)] tabular-nums">
            Mostrando {vendors.length} de {total}
          </p>
          <Button type="button" variant="outline" size="lg" onClick={() => go({ p: page + 1 })}>
            Cargar más tiendas
          </Button>
        </div>
      )}
    </section>
  );
}
