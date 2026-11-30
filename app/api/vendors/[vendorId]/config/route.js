import { NextResponse } from 'next/server';
import { isReservedSlug, RESERVED_SLUG_ERROR } from '@/app/lib/reserved-slugs';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { isCountryCode } from '@/app/lib/countries';
import { Sequelize } from 'sequelize';

export async function PUT(request, { params }) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resolvedParams = await params;
  const vendorId = resolvedParams.vendorId;
  if (session.user.vendorId !== vendorId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const { name, slug, whatsappPhone, slogan, country, state, city, isOnline } = body;

  if (!name || !slug || !whatsappPhone) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  if (country !== undefined && !isCountryCode(country)) {
    return NextResponse.json({ error: 'País inválido' }, { status: 400 });
  }

  if (isReservedSlug(slug)) {
    return NextResponse.json({ error: RESERVED_SLUG_ERROR }, { status: 400 });
  }

  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  // Check slug uniqueness for others
  const existingSlug = await db.Vendor.findOne({ where: { slug, id: { [Sequelize.Op.ne]: vendorId } } });
  if (existingSlug) {
    return NextResponse.json({ error: 'Slug already in use' }, { status: 409 });
  }

  const updateData = { name, slug, whatsappPhone, slogan, state: state || null, city: city || null };
  if (country) updateData.country = country;
  if (typeof isOnline === 'boolean') updateData.isOnline = isOnline;
  await vendor.update(updateData);
  const vendorPlain = vendor.get({ plain: true });

  return NextResponse.json({ vendor: vendorPlain }, { status: 200 });
}
