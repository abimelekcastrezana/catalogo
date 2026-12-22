"use client";

import { Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { emit, NEW_PRODUCT_EVENT } from "@/app/lib/editor-events";

// Tienda sin productos (panel del vendedor): invita a crear el primero.
export default function EmptyProducts() {
  return (
    <div className="text-center py-10 space-y-3">
      <p className="font-bold text-[var(--text)]">Tu tienda todavía no tiene productos</p>
      <p className="text-sm text-[var(--muted)]">Empieza con uno: nombre, precio y una foto. Lo demás puede esperar.</p>
      <Button onClick={() => emit(NEW_PRODUCT_EVENT)} className="gap-2"><Plus aria-hidden="true" />Crear mi primer producto</Button>
    </div>
  );
}
