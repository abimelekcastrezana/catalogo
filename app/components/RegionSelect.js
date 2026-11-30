'use client';

import { useId } from 'react';
import { MX_STATES, MX_MUNICIPALITIES } from '@/app/lib/mx-regions';
import * as F from '@/app/lib/form-styles';

// México usa listas de estado y municipio; el resto de países, texto libre.
export default function RegionSelect({ country, state = '', city = '', onStateChange, onCityChange }) {
  const id = useId();

  if (country !== 'MX') {
    return (
      <div className="grid sm:grid-cols-2 gap-3">
        <div className={F.field}>
          <label htmlFor={`${id}-state`} className={F.label}>Estado o provincia <span className={F.hint}>(opcional)</span></label>
          <input id={`${id}-state`} name="state" autoComplete="address-level1" className={F.input} value={state} maxLength={80} onChange={(e) => onStateChange(e.target.value)} />
        </div>
        <div className={F.field}>
          <label htmlFor={`${id}-city`} className={F.label}>Ciudad <span className={F.hint}>(opcional)</span></label>
          <input id={`${id}-city`} name="city" autoComplete="address-level2" className={F.input} value={city} maxLength={80} onChange={(e) => onCityChange(e.target.value)} />
        </div>
      </div>
    );
  }

  const municipalities = MX_MUNICIPALITIES[state] || [];

  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <div className={F.field}>
        <label htmlFor={`${id}-state`} className={F.label}>Estado</label>
        <select
          id={`${id}-state`}
          name="state"
          className={F.select}
          value={state}
          onChange={(e) => { onStateChange(e.target.value); onCityChange(''); }}
        >
          <option value="">Sin especificar</option>
          {MX_STATES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className={F.field}>
        <label htmlFor={`${id}-city`} className={F.label}>Municipio <span className={F.hint}>(opcional)</span></label>
        <select
          id={`${id}-city`}
          name="city"
          className={F.select}
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          disabled={!state}
        >
          <option value="">
            {state ? 'Selecciona municipio' : 'Primero elige estado'}
          </option>
          {municipalities.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
