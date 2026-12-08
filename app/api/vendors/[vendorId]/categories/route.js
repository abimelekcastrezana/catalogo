import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';
import { createCategory } from '@/lib/services/categoryService';
import { serviceErrorResponse } from '@/lib/services/serviceError';

export async function GET(request, { params }) {
  const resolvedParams = await params;
  const categories = await db.Category.findAll({
    where: { vendorId: resolvedParams.vendorId },
    order: [['position', 'ASC'], ['name', 'ASC']],
  });
  return NextResponse.json({ categories }, { status: 200 });
}

export async function POST(request, { params }) {
  const session = await getUserSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const resolvedParams = await params;
  if (session.user.vendorId !== resolvedParams.vendorId) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const category = await createCategory(resolvedParams.vendorId, await request.json());
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return serviceErrorResponse(error, 'Server error creating category');
  }
}
