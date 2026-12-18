import Link from 'next/link';
import { ShoppingBag, Info } from 'lucide-react';

const base = 'hit inline-flex h-10 items-center gap-2 rounded-lg border-2 px-4 text-sm';
const on = `${base} border-[var(--accent)] bg-[var(--accent-soft)] font-extrabold text-[var(--accent-text)]`;
const off = `${base} border-[var(--border)] font-bold text-[var(--muted)] hover:text-[var(--text)]`;

export default function StoreTabs({ slug, active = 'shop' }) {
  return (
    <nav aria-label="Secciones de la tienda" className="flex items-center justify-center gap-2">
      <Link href={`/${slug}`} aria-current={active === 'shop' ? 'page' : undefined} className={active === 'shop' ? on : off}>
        <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
        Vitrina
      </Link>
      <Link href={`/${slug}?tab=info`} aria-current={active === 'info' ? 'page' : undefined} className={active === 'info' ? on : off}>
        <Info className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
        Info
      </Link>
    </nav>
  );
}