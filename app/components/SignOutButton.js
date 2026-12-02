"use client";
import { signOut } from "next-auth/react";
import { LogOut } from 'lucide-react';
import { iconActionClass } from '@/app/components/iconActionClass';
import { Button } from '@/app/components/ui/button';

export default function SignOutButton({ compact = false }) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => signOut({ callbackUrl: '/' })}
      {...(compact && { 'aria-label': 'Cerrar sesión', title: 'Cerrar sesión', className: iconActionClass })}
    >
      {compact ? (
        <>
          <LogOut aria-hidden="true" />
        </>
      ) : 'Cerrar sesión'}
    </Button>
  );
}
