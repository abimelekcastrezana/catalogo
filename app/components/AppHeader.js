"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import ThemeSwitcher from './ThemeSwitcher';
import SignOutButton from './SignOutButton';
import { iconActionClass } from '@/app/components/iconActionClass';
import { Button } from '@/app/components/ui/button';
import { IconSwap } from '@/app/components/ui/icon-swap';
import { Menu, X } from 'lucide-react';

export default function AppHeader({ whatsappPhone }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: session, status } = useSession();
  const reservedPaths = ['/login', '/register', '/logout', '/admin', '/dashboard', '/planes', '/software-a-medida'];
  const isVendorPublic = /^\/[A-Za-z0-9_-]+$/.test(pathname || '') && !reservedPaths.includes(pathname);
  const isAuthenticated = Boolean(session);
  const isHome = pathname === '/';
  const showBrand = !isAuthenticated || isHome;

  // Editar tienda (base, categories, profile) lleva estos controles dentro de su propia tarjeta.
  const isVendorEditor = /^\/admin\/vendors\/[^/]+(\/(categories|profile))?\/?$/.test(pathname || '');

  // Dashboard del vendedor: su tarjeta ya trae tema y salir. El admin (panel sin tarjeta) y los
  // visitantes sin sesión conservan el encabezado; mientras carga la sesión no se pinta para evitar parpadeo.
  const isVendorDashboard = /^\/dashboard(\/(categories|profile|products\/reorder))?\/?$/.test(pathname || '')
    && (status === 'loading' || (status === 'authenticated' && session?.user?.role !== 'admin'));

  if (isVendorPublic || isVendorEditor || isVendorDashboard) return null;

  return (
    <header className="flex justify-between items-center gap-4 px-6 pt-5 max-w-[1200px] mx-auto">
      {showBrand ? (
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <img src="/tapi.svg" alt="" width={44} height={44} className="w-11 h-11" />
          <span className="text-2xl font-black tracking-tight text-[var(--tapi)]">tiendatap</span>
        </Link>
      ) : (
        <div className="h-9" />
      )}

      {/* Desktop */}
      <div className="hidden md:flex items-center gap-3 flex-wrap">
        <ThemeSwitcher />
        {isAuthenticated && <SignOutButton />}
        {!isAuthenticated && (
          <div className="flex gap-2 flex-wrap items-center">
            <Link href="/planes"><Button variant="ghost">Planes</Button></Link>
            <Link href="/software-a-medida"><Button variant="ghost">Software a medida</Button></Link>
            <Link href="/login"><Button variant="outline">Iniciar sesión</Button></Link>
            <Link href="/register"><Button variant="outline">Registrarse</Button></Link>
          </div>
        )}
      </div>

      {/* Mobile */}
      <div className="flex md:hidden items-center relative">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={iconActionClass}
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          <IconSwap active={menuOpen} from={Menu} to={X} />
        </Button>
        {menuOpen && (
          <div id="mobile-menu" className="anim-pop-in absolute right-0 top-[calc(100%+0.5rem)] z-50 min-w-[200px] p-3 bg-[var(--surface)] border-2 border-[var(--border)] rounded-2xl shadow-card grid gap-3">
            <ThemeSwitcher />
            {isAuthenticated ? (
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => { setMenuOpen(false); signOut({ callbackUrl: '/' }); }}
              >
                Cerrar sesión
              </Button>
            ) : (
              <>
                <Link href="/planes" onClick={() => setMenuOpen(false)}>
                  <Button variant="ghost" className="w-full">Planes</Button>
                </Link>
                <Link href="/software-a-medida" onClick={() => setMenuOpen(false)}>
                  <Button variant="ghost" className="w-full">Software a medida</Button>
                </Link>
                <Link href="/login" onClick={() => setMenuOpen(false)}>
                  <Button variant="outline" className="w-full">Iniciar sesión</Button>
                </Link>
                <Link href="/register" onClick={() => setMenuOpen(false)}>
                  <Button variant="outline" className="w-full">Registrarse</Button>
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
