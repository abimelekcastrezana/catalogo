import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { updateStoreConfig } from '@/lib/services/vendorService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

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

  try {
    const vendor = await updateStoreConfig(vendorId, await request.json());
    return NextResponse.json({ vendor }, { status: 200 });
  } catch (error) {
    return serviceErrorResponse(error, 'Server error updating store');
  }
}
