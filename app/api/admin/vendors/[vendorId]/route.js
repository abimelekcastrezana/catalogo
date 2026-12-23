import { NextResponse } from 'next/server';
import { isReservedSlug, RESERVED_SLUG_ERROR } from '@/app/lib/reserved-slugs';
import { getUserSession } from '@/lib/auth/getSession';
import bcrypt from 'bcrypt';
import { Op } from 'sequelize';
import db from '@/db/index.js';
import { revokeVendorApiKeys } from '@/lib/services/apiKeyService';
import { isBusinessType } from '@/app/lib/business-types';
import { isCountryCode } from '@/app/lib/countries';
import fs from 'fs';
import path from 'path';
import { uploadConfig } from '@/app/common/config.js';
import { PLAN_KEYS, isValidDateOnly, resolvePlanExpiry } from '@/app/lib/plans';

export async function PUT(request, { params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resolvedParams = await params;
  const body = await request.json();
  const { name, slug, whatsappPhone, slogan, tag1, tag2, businessType, isActive, isOnline, email, newPassword, state, city, plan, planExpiresAt, country } = body;
  const vendorId = resolvedParams.vendorId;
  const slugRegex = /^[A-Za-z0-9-]+$/;

  if (!name || !slug || !whatsappPhone) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }
  if (country !== undefined && !isCountryCode(country)) {
    return NextResponse.json({ error: 'País inválido' }, { status: 400 });
  }
  if (businessType !== undefined && businessType !== null && businessType !== '' && !isBusinessType(businessType)) {
    return NextResponse.json({ error: 'Giro inválido' }, { status: 400 });
  }
  if (plan !== undefined && !PLAN_KEYS.includes(plan)) {
    return NextResponse.json({ error: 'Plan inválido' }, { status: 400 });
  }
  if (planExpiresAt && !isValidDateOnly(planExpiresAt)) {
    return NextResponse.json({ error: 'Fecha de vencimiento inválida' }, { status: 400 });
  }
  if (!slugRegex.test(slug)) {
    return NextResponse.json({ error: 'Slug inválido. Solo letras, números y guiones.' }, { status: 400 });
  }

  if (isReservedSlug(slug)) {
    return NextResponse.json({ error: RESERVED_SLUG_ERROR }, { status: 400 });
  }

  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  const duplicate = await db.Vendor.findOne({ where: { slug, id: { [Op.ne]: vendorId } } });
  if (duplicate) {
    return NextResponse.json({ error: 'Slug already in use' }, { status: 409 });
  }

  const currentUser = await db.User.findOne({ where: { vendorId } });
  if (email) {
    const existingUser = await db.User.findOne({ where: { email } });
    if (existingUser && existingUser.vendorId !== vendorId) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }
  }

  try {
    vendor.name = name;
    vendor.slug = slug;
    vendor.whatsappPhone = whatsappPhone;
    vendor.slogan = slogan;
    // Los cambios rápidos de la lista no mandan tags ni giro: no se deben borrar.
    if (tag1 !== undefined) vendor.tag1 = tag1;
    if (tag2 !== undefined) vendor.tag2 = tag2;
    if (businessType !== undefined) vendor.businessType = businessType || null;
    vendor.isActive = Boolean(isActive);
    vendor.isOnline = typeof isOnline === 'boolean' ? isOnline : vendor.isOnline;
    if (country) vendor.country = country;
    // Los cambios rápidos de la lista (activar/en línea) no mandan región: no se debe borrar.
    if (state !== undefined) vendor.state = state || null;
    if (city !== undefined) vendor.city = city || null;
    const planChanged = Boolean(plan) && plan !== vendor.plan;
    if (plan) vendor.plan = plan;
    if (plan || planExpiresAt !== undefined) {
      vendor.planExpiresAt = resolvePlanExpiry(vendor.plan, planExpiresAt, planChanged ? null : vendor.planExpiresAt);
    }
    await vendor.save();

    if (email) {
      if (currentUser) {
        currentUser.email = email;
        if (newPassword) {
          currentUser.password = await bcrypt.hash(newPassword, 10);
          // Antes de guardar: si falla, la contraseña no cambia y se puede reintentar.
          await revokeVendorApiKeys(vendorId);
        }
        await currentUser.save();
      } else if (newPassword) {
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await db.User.create({ email, password: hashedPassword, vendorId, role: 'vendor' });
      }
    }

    return NextResponse.json({ vendor, user: currentUser || null }, { status: 200 });
  } catch (error) {
    console.error('Admin vendor update error:', error);
    return NextResponse.json({ error: 'Server error updating vendor' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const session = await getUserSession();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const resolvedParams = await params;
  const vendorId = resolvedParams.vendorId;
  const vendor = await db.Vendor.findByPk(vendorId);

  if (!vendor) {
    return NextResponse.json({ error: 'Vendor not found' }, { status: 404 });
  }

  const transaction = await db.sequelize.transaction();
  try {
    // Get all product IDs for this vendor
    const productIds = (await db.Product.findAll({ where: { vendorId }, attributes: ['id'], transaction })).map((p) => p.id);
    
    // Delete all image files from filesystem
    if (productIds.length) {
      const images = await db.ProductImage.findAll({ where: { productId: productIds }, transaction });
      images.forEach((img) => {
        const filePath = path.join(uploadConfig.basePath, img.path.replace('/uploads', ''));
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (err) {
            console.warn(`Failed to delete file ${filePath}:`, err.message);
          }
        }
      });
      
      // Also delete product folders
      productIds.forEach((productId) => {
        const folderPath = path.join(uploadConfig.basePath, 'products', productId);
        if (fs.existsSync(folderPath)) {
          try {
            fs.rmSync(folderPath, { recursive: true, force: true });
          } catch (err) {
            console.warn(`Failed to delete folder ${folderPath}:`, err.message);
          }
        }
      });
    }

    // Delete all database records
    const productIds2 = (await db.Product.findAll({ where: { vendorId }, attributes: ['id'], transaction })).map((p) => p.id);
    if (productIds2.length) {
      await db.ProductImage.destroy({ where: { productId: productIds2 }, transaction });
    }

    const cartIds = (await db.Cart.findAll({ where: { vendorId }, attributes: ['id'], transaction })).map((c) => c.id);
    if (cartIds.length) {
      await db.CartItem.destroy({ where: { cartId: cartIds }, transaction });
    }

    await db.Cart.destroy({ where: { vendorId }, transaction });
    await db.Product.destroy({ where: { vendorId }, transaction });
    await db.Category.destroy({ where: { vendorId }, transaction });
    await db.User.destroy({ where: { vendorId }, transaction });
    await vendor.destroy({ transaction });

    await transaction.commit();
    return NextResponse.json({ message: 'Vendor deleted' }, { status: 200 });
  } catch (error) {
    await transaction.rollback();
    console.error('Admin vendor delete error:', error);
    return NextResponse.json({ error: 'Server error deleting vendor' }, { status: 500 });
  }
}
