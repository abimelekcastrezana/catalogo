"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BusinessTypeSelect from '@/app/components/BusinessTypeSelect';
import * as F from '@/app/lib/form-styles';
import { DEFAULT_PLAN } from '@/app/lib/plans';
import PlanSelect from './PlanSelect';
import ImageFileInput from '@/app/components/ImageFileInput';
import { CountrySelect, WhatsappField } from '@/app/components/CountryFields';
import { DEFAULT_COUNTRY, buildPhone } from '@/app/lib/countries';

export default function CreateVendorForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [dialCountry, setDialCountry] = useState(DEFAULT_COUNTRY);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [slogan, setSlogan] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tag1, setTag1] = useState('');
  const [tag2, setTag2] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const [planExpiresAt, setPlanExpiresAt] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!/^[A-Za-z0-9-]+$/.test(slug)) { setMessage('El slug solo puede contener letras, números y guiones.'); return; }
    setIsSubmitting(true);

    const res = await fetch('/api/admin/vendors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, slug, whatsappPhone: buildPhone(dialCountry, whatsappNumber), country, slogan, businessType, tag1, tag2, email, password, plan, planExpiresAt }),
    });
    const data = await res.json();
    if (!res.ok) { setMessage(data.error || 'Error al crear la tienda'); setIsSubmitting(false); return; }

    if (logoFile && data.vendor?.id) {
      const fd = new FormData();
      fd.append('logo', logoFile);
      const upRes = await fetch(`/api/admin/vendors/${data.vendor.id}/logo`, { method: 'POST', body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) { setMessage(upData.error || 'Tienda creada, pero el logo falló'); setIsSubmitting(false); return; }
    }

    setMessage('Tienda y usuario creados correctamente');
    setName(''); setSlug(''); setCountry(DEFAULT_COUNTRY); setDialCountry(DEFAULT_COUNTRY); setWhatsappNumber('');
    setLogoFile(null); setSlogan(''); setEmail(''); setPassword(''); setTag1(''); setTag2(''); setBusinessType('');
    setIsSubmitting(false);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 max-w-lg">
      <div className={F.field}>
        <label className={F.label}>Nombre de la tienda</label>
        <input className={F.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mi Tienda" required />
      </div>
      <div className={F.field}>
        <label className={F.label}>Slug</label>
        <input className={F.input} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="mi-tienda" required pattern="[A-Za-z0-9-]+" />
      </div>
      <div className={F.field}>
        <label className={F.label}>Slogan</label>
        <input className={F.input} value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="Slogan de la tienda" />
      </div>

      <CountrySelect value={country} onChange={(code) => { setCountry(code); setDialCountry(code); }} />
      <WhatsappField dialCountry={dialCountry} onDialCountryChange={setDialCountry} number={whatsappNumber} onNumberChange={setWhatsappNumber} />

      <BusinessTypeSelect value={businessType} onChange={setBusinessType} />
      <div className="grid grid-cols-2 gap-3">
        <div className={F.field}>
          <label className={F.label}>Palabra de búsqueda 1</label>
          <input className={F.input} value={tag1} onChange={(e) => setTag1(e.target.value)} placeholder="Ej. uñas" />
        </div>
        <div className={F.field}>
          <label className={F.label}>Palabra de búsqueda 2</label>
          <input className={F.input} value={tag2} onChange={(e) => setTag2(e.target.value)} placeholder="Ej. pestañas" />
        </div>
      </div>

      <div className={F.field}>
        <label className={F.label}>Logo (opcional)</label>
        <ImageFileInput className={F.input} onChange={setLogoFile} />
      </div>

      <hr className={F.divider} />
      <PlanSelect
        plan={plan}
        expiresAt={planExpiresAt}
        onChange={(next) => { setPlan(next.plan); setPlanExpiresAt(next.expiresAt); }}
      />

      <hr className={F.divider} />
      <p className={F.sectionTitle}>Usuario del vendedor</p>

      <div className={F.field}>
        <label className={F.label}>Email</label>
        <input className={F.input} value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="vendedor@email.com" required />
      </div>
      <div className={F.field}>
        <label className={F.label}>Contraseña</label>
        <input className={F.input} value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Contraseña" required />
      </div>

      <button type="submit" className="primary-button" disabled={isSubmitting}>
        {isSubmitting ? 'Creando...' : 'Crear tienda y usuario'}
      </button>
      {message && <p className={F.msg(message)}>{message}</p>}
    </form>
  );
}
