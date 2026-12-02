import db from '@/db/index.js';
import AddCategoryForm from './AddCategoryForm';
import { apiBaseFor } from './roles';
import SortableCategoryList from '@/app/components/SortableCategoryList';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import PlanUsage from '@/app/components/PlanUsage';
import { getPlan, isAtLimit, categoryLimitMessage } from '@/app/lib/plans';

// Vista "Categorías" compartida (admin y vendedor).
export default async function CategoriesView({ vendorId, role }) {
  const vendor = await db.Vendor.findByPk(vendorId);
  if (!vendor) return null;

  const categories = (await db.Category.findAll({
    where: { vendorId },
    order: [['position', 'ASC'], ['name', 'ASC']],
  })).map((c) => c.get({ plain: true }));
  const plan = getPlan(vendor.plan);
  const atCategoryLimit = isAtLimit(plan.maxCategories, categories.length);
  const apiBase = apiBaseFor(role);

  return (
    <>
      <PlanUsage
        plan={plan}
        count={categories.length}
        limit={plan.maxCategories}
        noun="categorías"
        showBadge={role === 'admin'}
        expiresAt={role === 'admin' ? vendor.planExpiresAt : undefined}
        plansHref={role === 'admin' ? '/planes' : undefined}
      />

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="border-[var(--border)] bg-[var(--surface)]">
          <CardHeader>
            <CardTitle className="text-lg">Agregar categoría</CardTitle>
          </CardHeader>
          <CardContent>
            {atCategoryLimit ? (
              <p className="text-sm text-[var(--muted)]">{categoryLimitMessage(plan)}</p>
            ) : (
              <AddCategoryForm vendorId={vendorId} role={role} />
            )}
          </CardContent>
        </Card>

        <Card className="border-[var(--border)] bg-[var(--surface)]">
          <CardHeader>
            <CardTitle className="text-lg">Ordenar categorías</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {categories.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Aún no hay categorías. Crea la primera.</p>
            ) : (
              <SortableCategoryList
                categories={categories}
                reorderEndpoint={`${apiBase}/${vendorId}/categories/reorder`}
                deleteEndpoint={`${apiBase}/${vendorId}/categories`}
                editEndpoint={`${apiBase}/${vendorId}/categories`}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
