'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { iconActionClass } from '@/app/components/iconActionClass';
import { Button } from '@/app/components/ui/button';

export default function BackButton({ fallback = '/admin', compact = false }) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallback);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={handleBack}
      {...(compact && { 'aria-label': 'Volver', title: 'Volver', className: iconActionClass })}
    >
      {compact ? (
        <>
          <ArrowLeft aria-hidden="true" />
        </>
      ) : 'Volver'}
    </Button>
  );
}
