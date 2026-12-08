import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { reorderProducts } from '@/lib/services/productService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export async function PATCH(request, { params }) {
  const session = await getUserSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const resolvedParams = await params;
  const { ids } = await request.json();

  try {
    await reorderProducts(resolvedParams.vendorId, ids);

    // Invalidar el caché de la página pública del vendedor
    const vendor = await db.Vendor.findByPk(resolvedParams.vendorId);
    if (vendor) {
      revalidatePath(`/${vendor.slug}`);
    }

    const response = NextResponse.json({ success: true }, { status: 200 });
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return response;
  } catch (error) {
    return serviceErrorResponse(error, 'Server error reordering products');
  }
}
