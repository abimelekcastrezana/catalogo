import db from '@/db/index.js';
import BackButton from '@/app/components/BackButton';
import SortableProductsByCategory from '@/app/components/SortableProductsByCategory';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import AccessMessage from './AccessMessage';
import { apiBaseFor } from './roles';

// Pantalla "Reordenar productos" compartida. basePath = a dónde regresa Volver.
export default async function ReorderView({ vendorId, basePath, role }) {
  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) return <AccessMessage kind="notFound" backHref={basePath} />;

  const [products, categories] = await Promise.all([
    db.Product.findAll({
      where: { vendorId },
      order: [['position', 'ASC'], ['createdAt', 'DESC']],
      include: [{ model: db.Category }],
    }),
    db.Category.findAll({ where: { vendorId }, order: [['position', 'ASC'], ['name', 'ASC']] }),
  ]);

  return (
    <main className="page-shell">
      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardHeader>
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="page-title">Reordenar productos</CardTitle>
              <p className="page-subtitle">{vendor.name} — arrastra para organizar por categoría.</p>
            </div>
            <BackButton fallback={basePath} />
          </div>
        </CardHeader>
      </Card>

      <Card className="border-[var(--border)] bg-[var(--surface)]">
        <CardContent className="pt-6">
          <SortableProductsByCategory
            products={products.map((p) => p.get({ plain: true }))}
            categories={categories.map((c) => c.get({ plain: true }))}
            reorderEndpoint={`${apiBaseFor(role)}/${vendorId}/products/reorder`}
          />
        </CardContent>
      </Card>
    </main>
  );
}
