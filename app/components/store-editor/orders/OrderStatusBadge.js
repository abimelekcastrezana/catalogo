import { Sparkles, CircleCheck, ChefHat, PackageCheck, BadgeCheck, CircleX } from 'lucide-react';
import { Badge } from '@/app/components/ui/badge';
import { ORDER_STATUS_META } from '@/app/lib/order-status';

const ICONS = { Sparkles, CircleCheck, ChefHat, PackageCheck, BadgeCheck, CircleX };

// Pastilla de estado: texto + icono + color (nunca solo color).
export default function OrderStatusBadge({ status, className = '' }) {
  const meta = ORDER_STATUS_META[status];
  if (!meta) return <Badge variant="outline" className={className}>{status}</Badge>;
  const Icon = ICONS[meta.icon];
  return (
    <Badge variant="outline" className={`gap-1 whitespace-nowrap ${meta.tone} ${className}`}>
      {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />}
      {meta.label}
    </Badge>
  );
}
