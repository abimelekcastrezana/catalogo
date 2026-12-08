import { getPlan, planExpires, DEFAULT_PLAN } from '@/app/lib/plans';
import { localDate } from './format';

// Dentro de las herramientas de agentes un plan vencido cuenta como Free (la web no cambia).
// El día de vencimiento todavía cuenta.
export function effectivePlan(vendor) {
  const stored = getPlan(vendor.plan);
  const expired = planExpires(stored.key) && Boolean(vendor.planExpiresAt) && vendor.planExpiresAt < localDate();
  return { plan: expired ? getPlan(DEFAULT_PLAN) : stored, stored, expired };
}
