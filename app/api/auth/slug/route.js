import { NextResponse } from 'next/server';
import db from '@/db/index.js';
import { allowRequest, clientIp } from '@/lib/rate-limit';
import { isReservedSlug } from '@/app/lib/reserved-slugs';
import { SLUG_PATTERN } from '@/app/lib/slug';

// ¿Está libre esta dirección? Si no, sugiere una parecida (para el registro).
export async function GET(request) {
  if (!allowRequest(`slug-check:${clientIp(request)}`, { limit: 60, windowMs: 60000 })) {
    return NextResponse.json({ error: 'Demasiadas consultas' }, { status: 429 });
  }
  const slug = (new URL(request.url).searchParams.get('slug') || '').trim().toLowerCase();
  if (!slug || slug.length > 100 || !SLUG_PATTERN.test(slug)) {
    return NextResponse.json({ available: false, reason: 'invalid' });
  }
  const taken = async (s) => isReservedSlug(s) || Boolean(await db.Vendor.findOne({ where: { slug: s }, attributes: ['id'] }));
  if (!(await taken(slug))) return NextResponse.json({ available: true });

  for (let n = 2; n <= 20; n += 1) {
    const candidate = `${slug}-${n}`;
    if (!(await taken(candidate))) return NextResponse.json({ available: false, reason: 'taken', suggestion: candidate });
  }
  return NextResponse.json({ available: false, reason: 'taken' });
}
