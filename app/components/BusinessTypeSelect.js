'use client';

import { useId } from 'react';
import { BUSINESS_TYPES, getBusinessType } from '@/app/lib/business-types';
import * as F from '@/app/lib/form-styles';

// Giro del negocio (lista cerrada): con él la tienda aparece en su filtro del directorio de la home.
export default function BusinessTypeSelect({ value = '', onChange }) {
  const id = useId();
  const current = getBusinessType(value);

  return (
    <div className={F.field}>
      <label htmlFor={id} className={F.label}>Giro de tu negocio</label>
      <select id={id} name="businessType" className={F.select} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elige uno…</option>
        {BUSINESS_TYPES.map((t) => (
          <option key={t.key} value={t.key}>{t.label}</option>
        ))}
      </select>
      <span className={F.hint}>
        {current ? `${current.description}. ` : ''}Así te encuentran en el directorio de TiendaTap.
      </span>
    </div>
  );
}
