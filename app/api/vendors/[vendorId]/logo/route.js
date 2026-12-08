import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { assertUploadSize } from '@/lib/services/imageService';
import { saveLogo } from '@/lib/services/photoService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export const maxDuration = 60;

export async function POST(request, { params }) {
  const session = await getUserSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resolvedParams = await params;
  const vendorId = resolvedParams.vendorId;

  if (session.user.vendorId !== vendorId && session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  try {
    assertUploadSize(request);
    const formData = await request.formData();
    const logoFile = formData.get('logo');
    if (!logoFile || typeof logoFile.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Logo no enviado' }, { status: 400 });
    }

    await saveLogo(vendor, logoFile);
  } catch (error) {
    return serviceErrorResponse(error, 'Server error uploading logo');
  }

  return NextResponse.json({ vendor }, { status: 200 });
}
