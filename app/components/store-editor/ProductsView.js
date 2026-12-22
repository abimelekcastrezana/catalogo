import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpDown, Package } from 'lucide-react';
import db from '@/db/index.js';
import AddProductCard from './products/AddProductCard';
import ProductFilter from './products/ProductFilter';
import ProductRow from './products/ProductRow';
import OnlineToggle from './OnlineToggle';
import { apiBaseFor } from './roles';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import PlanUsage from '@/app/components/PlanUsage';
import { getPlan } from '@/app/lib/plans';
import { visibleProductIds } from '@/lib/plan-limits';
import { withSortedRelations } from '@/app/lib/products';
import EmptyProducts from './products/EmptyProducts';

const ITEMS_PER_PAGE = 12;

// Vista "Productos" compartida. El wrapper (admin o dashboard) ya resolvió la autorización
// y decide el vendorId; esta vista confía en él.
export default async function ProductsView({ vendorId, basePath, role, searchParams }) {
  const sp = (await searchParams) || {};
  const categoryId = sp.categoryId || '';
  const rawPage = parseInt(sp.page ?? '1', 10);
  const currentPage = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;

  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) return null;

  const plan = getPlan(vendor.plan);
  const apiBase = apiBaseFor(role);
  const categoryModels = plan.maxCategories === 0 ? [] : await db.Category.findAll({
    where: { vendorId },
    order: [['name', 'ASC']],
  });
  const categories = categoryModels.map((c) => c.get({ plain: true }));

  const productWhere = { vendorId };
  if (categoryId) productWhere.categoryId = categoryId;

  const vendorProductCount = await db.Product.count({ where: { vendorId } });
  const totalProducts = categoryId ? await db.Product.count({ where: productWhere }) : vendorProductCount;
  const totalPages = Math.max(1, Math.ceil(totalProducts / ITEMS_PER_PAGE));
  const pageToFetch = Math.min(currentPage, totalPages);

  const productModels = await db.Product.findAll({
    where: productWhere,
    include: [
      { model: db.ProductImage, order: [['position', 'ASC']] },
      { model: db.Category },
      { model: db.ProductVariant, order: [['position', 'ASC']] },
    ],
    order: [['position', 'ASC'], ['createdAt', 'DESC']],
    limit: ITEMS_PER_PAGE,
    offset: (pageToFetch - 1) * ITEMS_PER_PAGE,
  });
  const products = productModels.map((p) => withSortedRelations(p.get({ plain: true })));
  const visibleIds = vendorProductCount > (plan.maxProducts ?? Infinity) ? await visibleProductIds(vendorId, plan) : null;

  const buildPageLink = (page) => {
    const params = new URLSearchParams();
    if (categoryId) params.set('categoryId', categoryId);
    params.set('page', String(page));
    return `${basePath}?${params.toString()}`;
  };

  const addCard = (
    <AddProductCard vendorId={vendorId} categories={categories} apiBase={apiBase} plan={plan} productCount={vendorProductCount} />
  );

  return (
    <>
      {/* Barra de herramientas */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="space-y-2">
          <PlanUsage
            plan={plan}
            count={vendorProductCount}
            limit={plan.maxProducts}
            noun="productos"
            // El vendedor ve badge, vencimiento y "Ver planes" arriba de todo (PlanLine); aquí solo el contador.
            showBadge={role === 'admin'}
            expiresAt={role === 'admin' ? vendor.planExpiresAt : undefined}
            plansHref={role === 'admin' ? '/planes' : undefined}
          />
          {role === 'vendor' && (
            <OnlineToggle
              vendorId={vendor.id}
              initialIsOnline={vendor.isOnline ?? true}
              vendorData={{
                name: vendor.name,
                slug: vendor.slug,
                whatsappPhone: vendor.whatsappPhone,
                slogan: vendor.slogan || '',
                state: vendor.state || '',
                city: vendor.city || '',
              }}
            />
          )}
          {categoryId && (
            <p className="text-sm text-[var(--muted)]">
              {totalProducts} producto{totalProducts !== 1 ? 's' : ''} en esta categoría
            </p>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          {addCard}
          <Link href={`${basePath}/products/reorder`}>
            <Button variant="ghost" aria-label="Reordenar" title="Reordenar" className="gap-2 w-11 px-0 sm:w-auto sm:h-9 sm:px-4 sm:text-[13px]">
              <ArrowUpDown aria-hidden="true" />
              <span className="hidden sm:inline">Reordenar</span>
            </Button>
          </Link>
        </div>
      </div>

      {categories.length > 0 && <ProductFilter categories={categories} />}

      {/* Grid de productos */}
      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardContent className="pt-6">
          {products.length === 0 && role === 'vendor' && !categoryId ? (
            <EmptyProducts />
          ) : products.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <Package className="mx-auto h-10 w-10 text-[var(--muted)]" strokeWidth={1.5} aria-hidden="true" />
              <p className="text-[var(--muted)]">No hay productos aún.</p>
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))]">
              {products.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  vendorId={vendorId}
                  categories={categories}
                  apiBase={apiBase}
                  plan={plan}
                  hiddenByPlan={!!visibleIds && product.isActive && !visibleIds.includes(product.id)}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-6 flex-wrap">
              {pageToFetch > 1 && (
                <Link href={buildPageLink(pageToFetch - 1)}>
                  <Button variant="ghost" size="sm"><ArrowLeft aria-hidden="true" /> Anterior</Button>
                </Link>
              )}
              <span className="text-sm text-[var(--muted)]">Página {pageToFetch} de {totalPages}</span>
              {pageToFetch < totalPages && (
                <Link href={buildPageLink(pageToFetch + 1)}>
                  <Button variant="ghost" size="sm">Siguiente <ArrowRight aria-hidden="true" /></Button>
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
