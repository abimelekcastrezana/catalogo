import { NextResponse } from 'next/server';
import { allowRequest } from '@/lib/rate-limit';
import { vendorForAssistant } from '@/lib/assistant/session';
import { verifyProposal } from '@/lib/assistant/proposals';
import { runProposal } from '@/lib/assistant/tapi';

// El usuario confirmó los cambios que propuso Tapi. Se ejecuta exactamente lo firmado, solo si la
// propuesta es de esta misma tienda y de este mismo usuario.
export async function POST(request) {
  const auth = await vendorForAssistant();
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { session, vendor } = auth;
  if (!allowRequest(`tapi-confirm:${session.user.id}`, { limit: 20, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Vas muy rápido. Espera un momento.' }, { status: 429 });
  }

  const { token } = await request.json().catch(() => ({}));
  const proposal = verifyProposal(token);
  if (!proposal) return NextResponse.json({ error: 'Esta propuesta ya venció. Pídele a Tapi que la repita.' }, { status: 400 });
  if (proposal.v !== vendor.id || proposal.u !== session.user.id) {
    return NextResponse.json({ error: 'Esta propuesta no es de tu tienda.' }, { status: 403 });
  }

  const results = await runProposal({ proposal, vendorId: vendor.id, userId: session.user.id });
  return NextResponse.json({ results });
}
