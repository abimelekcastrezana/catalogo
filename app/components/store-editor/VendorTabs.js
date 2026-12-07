'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Package, Tags, Store, ClipboardList } from 'lucide-react';
import { ORDER_COUNTS_EVENT } from './orderEvents';
import { OrderAlertToast, useOrderAlerts } from './OrderAlerts';

// basePath: '/admin/vendors/<id>' (admin) o '/dashboard' (vendedor).
// vendorId/role: para consultar cuántos pedidos nuevos hay (contador de la pestaña "Pedidos").
export default function VendorTabs({ basePath, vendorId, role }) {
  const pathname = usePathname();
  const base = basePath;
  const onOrders = pathname.startsWith(`${base}/orders`);
  const { newCount: newOrders, setNewCount, toast, dismissToast, flash } = useOrderAlerts({ vendorId, role, ordersHref: `${base}/orders` });
  useEffect(() => {
    const onCounts = (event) => setNewCount(Number(event.detail?.nuevo) || 0);
    window.addEventListener(ORDER_COUNTS_EVENT, onCounts);
    return () => window.removeEventListener(ORDER_COUNTS_EVENT, onCounts);
  }, [setNewCount]);
  const tabs = [
    { href: base, label: 'Productos', icon: Package, active: pathname === base },
    { href: `${base}/categories`, label: 'Categorías', icon: Tags, active: pathname.startsWith(`${base}/categories`) },
    { href: `${base}/orders`, label: 'Pedidos', icon: ClipboardList, active: onOrders, count: newOrders, flash },
    { href: `${base}/profile`, label: 'Perfil', icon: Store, active: pathname.startsWith(`${base}/profile`) },
  ];

  return (
    <>
    <nav aria-label="Secciones de la tienda" className="flex items-center gap-4 sm:gap-6 border-b border-[var(--border)] max-sm:overflow-x-auto max-sm:pb-px max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden">
      {tabs.map(({ href, label, icon: Icon, active, count, flash: tabFlash }) => (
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
          {count > 0 && (
            <span key={tabFlash || 0} className={`${tabFlash ? 'anim-bump ' : ''}inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[11px] font-extrabold leading-none text-[var(--accent-fg)] tabular-nums`}>
              <span aria-hidden="true">{count > 99 ? '99+' : count}</span>
              <span className="sr-only">{count === 1 ? ' pedido nuevo' : ' pedidos nuevos'}</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
    <OrderAlertToast toast={toast} ordersHref={`${base}/orders`} onDismiss={dismissToast} />
    </>
  );
}
