"use client";

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export default function ProductFilter({ categories }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const currentCategory = searchParams.get('categoryId') || '';
  const [categoryId, setCategoryId] = useState(currentCategory);

  useEffect(() => { setCategoryId(currentCategory); }, [currentCategory]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const params = new URLSearchParams(window.location.search);
    if (categoryId) { params.set('categoryId', categoryId); } else { params.delete('categoryId'); }
    params.delete('page');
    const queryString = params.toString();
    router.push(`${pathname}${queryString ? `?${queryString}` : ''}`);
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-2 flex-wrap">
      <div className="grid gap-1">
        <label htmlFor="product-filter-category" className="text-xs font-bold text-[var(--muted)]">Categoría</label>
        <select
          id="product-filter-category"
          name="categoryId"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="select min-w-[160px]"
        >
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <button type="submit" className="secondary-button">Filtrar</button>
    </form>
  );
}
