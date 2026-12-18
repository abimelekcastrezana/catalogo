import { NextResponse } from 'next/server';
import { getUserSession } from '@/lib/auth/getSession';
import db from '@/db/index.js';

export async function PUT(request, { params }) {
  try {
    // Verificar sesión
    const session = await getUserSession();
    console.log('SESIÓN OBTENIDA:', session);
    console.log('COOKIES:', request.headers.get('cookie'));

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Obtener ID del vendedor
    const resolvedParams = await params;
    const vendorId = resolvedParams.vendorId;

    // Verificar permisos
    if (session.user.vendorId !== vendorId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Obtener información enviada
    const body = await request.json();

    const { about, address, hours, instagram, facebook } = body;

    // Validar campos
    const fields = { about, address, hours, instagram, facebook };

    if (Object.values(fields).some(
      value => value !== undefined &&
        value !== null &&
        typeof value !== 'string'
    )) {
      return NextResponse.json(
        { error: 'Invalid fields' },
        { status: 400 }
      );
    }

    // Validar enlaces de redes sociales
if (instagram && !/^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+\/?$/.test(instagram)) {
  return NextResponse.json(
    { error: 'Invalid Instagram URL' },
    { status: 400 }
  );
}

if (facebook && !/^https:\/\/(www\.)?facebook\.com\/[a-zA-Z0-9.]+\/?$/.test(facebook)) {
  return NextResponse.json(
    { error: 'Invalid Facebook URL' },
    { status: 400 }
  );
}

    // Buscar vendedor
    const vendor = await db.Vendor.findByPk(vendorId);

    if (!vendor) {
      return NextResponse.json(
        { error: 'Vendor not found' },
        { status: 404 }
      );
    }

    // Actualizar información
    await vendor.update({
      about: about ?? null,
      address: address ?? null,
      hours: hours ?? null,
      instagram: instagram ?? null,
      facebook: facebook ?? null,
    });

    return NextResponse.json(
      {
        message: 'Información actualizada correctamente',
        vendor
      },
      { status: 200 }
    );

  } catch (error) {
    console.error('Vendor info update error:', error);

    return NextResponse.json(
      { error: 'Server error updating vendor info' },
      { status: 500 }
    );
  }
}
