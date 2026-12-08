import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { createStore } from '@/lib/services/vendorService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export async function POST(request) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    return NextResponse.json(await createStore(await request.json()), { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, 'Server error creating vendor');
  }
}
