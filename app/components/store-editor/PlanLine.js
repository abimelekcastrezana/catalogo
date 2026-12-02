import Link from 'next/link';
import { Badge } from '@/app/components/ui/badge';
import { getPlan, formatPlanExpiry } from '@/app/lib/plans';

// Línea simple del plan (badge · vence el … · Ver planes), sin caja. La usa el vendedor arriba de todo.
export default function PlanLine({ plan: planKey, expiresAt }) {
  const plan = getPlan(planKey);
  return (
    <div className="flex items-center gap-x-2 gap-y-1 flex-wrap">
      <Badge variant="outline">Plan {plan.label}</Badge>
      {expiresAt && <span className="text-sm text-[var(--muted)]">vence el {formatPlanExpiry(expiresAt)}</span>}
      <Link href="/planes" className="text-sm font-bold text-[var(--accent-text)] hover:underline">Ver planes</Link>
    </div>
  );
}
