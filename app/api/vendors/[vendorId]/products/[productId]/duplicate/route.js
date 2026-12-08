import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import { duplicateProduct } from '@/lib/services/productService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export async function POST(request, { params }) {
  const session = await getUserSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { vendorId, productId } = await params;
  if (session.user.vendorId !== vendorId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    return NextResponse.json({ product: await duplicateProduct(vendorId, productId) }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, 'Server error duplicating product');
  }
}
