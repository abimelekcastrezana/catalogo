'use client';

import { useId } from 'react';
import { COUNTRIES, FREQUENT_COUNTRIES } from '@/app/lib/countries';
import * as F from '@/app/lib/form-styles';

function Options({ render }) {
  return (
    <>
      <optgroup label="Frecuentes">
        {FREQUENT_COUNTRIES.map((c) => <option key={c.code} value={c.code}>{render(c)}</option>)}
      </optgroup>
      <optgroup label="Todos los países">
        {COUNTRIES.filter((c) => !FREQUENT_COUNTRIES.includes(c)).map((c) => <option key={c.code} value={c.code}>{render(c)}</option>)}
      </optgroup>
    </>
  );
}

export function CountrySelect({ value, onChange }) {
  const id = useId();
  return (
    <div className={F.field}>
      <label htmlFor={id} className={F.label}>País de la tienda</label>
      <select id={id} name="country" autoComplete="country" className={F.select} value={value} onChange={(e) => onChange(e.target.value)}>
        <Options render={(c) => c.name} />
      </select>
    </div>
  );
}

// La lada sigue al país de la tienda, pero se puede cambiar (p. ej. un número extranjero).
export function WhatsappField({ dialCountry, onDialCountryChange, number, onNumberChange }) {
  const id = useId();
  return (
    <div className="grid grid-cols-[116px_1fr] gap-3">
      <div className={F.field}>
        <label htmlFor={`${id}-dial`} className={F.label}>Lada</label>
        <select id={`${id}-dial`} name="dial-country" className={F.select} value={dialCountry} onChange={(e) => onDialCountryChange(e.target.value)}>
          <Options render={(c) => `${c.dial} ${c.name}`} />
        </select>
      </div>
      <div className={F.field}>
        <label htmlFor={`${id}-phone`} className={F.label}>WhatsApp</label>
        <input id={`${id}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel-national" className={F.input} value={number} onChange={(e) => onNumberChange(e.target.value)} placeholder="6222334455" required />
      </div>
    </div>
  );
}
