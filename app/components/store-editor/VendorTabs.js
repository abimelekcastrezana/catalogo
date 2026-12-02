'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Package, Tags, Store } from 'lucide-react';

// basePath: '/admin/vendors/<id>' (admin) o '/dashboard' (vendedor).
export default function VendorTabs({ basePath }) {
  const pathname = usePathname();
  const base = basePath;
  const tabs = [
    { href: base, label: 'Productos', icon: Package, active: pathname === base },
    { href: `${base}/categories`, label: 'Categorías', icon: Tags, active: pathname.startsWith(`${base}/categories`) },
    { href: `${base}/profile`, label: 'Perfil', icon: Store, active: pathname.startsWith(`${base}/profile`) },
  ];

  return (
    <nav aria-label="Secciones de la tienda" className="flex items-center gap-5 sm:gap-6 border-b border-[var(--border)]">
      {tabs.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? 'page' : undefined}
          className={`-mb-px inline-flex h-10 items-center gap-2 border-b-2 text-sm whitespace-nowrap transition-colors hover:text-[var(--accent-text)] active:text-[var(--accent-text)] ${
            active
              ? 'border-[var(--accent)] font-extrabold text-[var(--accent-text)]'
              : 'border-transparent font-bold text-[var(--muted)]'
          }`}
        >
          <Icon className="hidden sm:block h-[18px] w-[18px]" strokeWidth={active ? 2 : 1.75} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
