"use client";

import { useEffect, useState } from 'react';
import { NEW_PRODUCT_EVENT } from '@/app/lib/editor-events';
import { Plus, Ticket } from 'lucide-react';
import AddProductForm from './AddProductForm';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/app/components/ui/sheet';
import { Button } from '@/app/components/ui/button';
import { isAtLimit, productLimitMessage } from '@/app/lib/plans';

export default function AddProductCard({ vendorId, categories, apiBase = '/api/vendors', plan, productCount }) {
  const [kind, setKind] = useState(null); // null = cerrado | 'product' | 'card'
  const open = kind !== null;
  const isCard = kind === 'card';
  const atLimit = isAtLimit(plan.maxProducts, productCount);

  // Los primeros pasos y Tapi abren el formulario sin tener que buscar el botón.
  useEffect(() => {
    const open = () => { if (!atLimit) setKind('product'); };
    window.addEventListener(NEW_PRODUCT_EVENT, open);
    return () => window.removeEventListener(NEW_PRODUCT_EVENT, open);
  }, [atLimit]);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setKind('product')}
        disabled={atLimit}
        title={atLimit ? productLimitMessage(plan) : 'Crear producto'}
        aria-label="Crear producto"
        className="gap-2 w-11 px-0 sm:w-auto sm:px-5"
      >
        <Plus aria-hidden="true" />
        <span className="hidden sm:inline">Crear producto</span>
      </Button>
      <Button
        variant="outline"
        onClick={() => setKind('card')}
        disabled={atLimit}
        title={atLimit ? productLimitMessage(plan) : 'Crear suscripción'}
        aria-label="Crear suscripción"
        className="gap-2 w-11 px-0 sm:w-auto sm:px-5"
      >
        <Ticket aria-hidden="true" />
        <span className="hidden sm:inline">Crear suscripción</span>
      </Button>

      <Sheet open={open} onOpenChange={(v) => !v && setKind(null)}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-[560px] overflow-y-auto bg-[var(--bg)] text-[var(--text)]"
        >
          <SheetHeader className="mb-6">
            <SheetTitle className="text-xl text-[var(--text)]">{isCard ? 'Nueva suscripción' : 'Nuevo producto'}</SheetTitle>
          </SheetHeader>
          <AddProductForm
            vendorId={vendorId}
            categories={categories}
            apiBase={apiBase}
            plan={plan}
            kind={kind || 'product'}
            onSuccess={() => {
              setKind(null);
              window.location.reload();
            }}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
