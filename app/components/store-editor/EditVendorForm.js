"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import * as F from '@/app/lib/form-styles';
import RegionSelect from '@/app/components/RegionSelect';
import { getPlan } from '@/app/lib/plans';
import PlanSelect from '@/app/admin/vendors/PlanSelect';
import ImageFileInput from '@/app/components/ImageFileInput';
import { CountrySelect, WhatsappField } from '@/app/components/CountryFields';
import { DEFAULT_COUNTRY, buildPhone, splitPhone } from '@/app/lib/countries';

// role 'admin': todos los campos (tags, plan, usuario, activa) vía /api/admin/vendors.
// role 'vendor': solo los datos de su tienda vía /api/vendors/<id>/config (el servidor valida que sea suya).
export default function EditVendorForm({ vendor, role = 'admin' }) {
  const isAdmin = role === 'admin';
  const router = useRouter();
  const [name, setName] = useState(vendor.name || '');
  const [slug, setSlug] = useState(vendor.slug || '');
  const initialCountry = vendor.country || DEFAULT_COUNTRY;
  const [country, setCountry] = useState(initialCountry);
  const [dialCountry, setDialCountry] = useState(() => splitPhone(vendor.whatsappPhone, initialCountry).dialCountry);
  const [whatsappNumber, setWhatsappNumber] = useState(() => splitPhone(vendor.whatsappPhone, initialCountry).number);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(
    vendor.logoUrl ? (vendor.logoUrl.startsWith('/') ? `/api/uploads${vendor.logoUrl.replace(/^\/uploads\/?/, '/')}` : vendor.logoUrl) : null
  );
  const [slogan, setSlogan] = useState(vendor.slogan || '');
  const [tag1, setTag1] = useState(vendor.tag1 || '');
  const [tag2, setTag2] = useState(vendor.tag2 || '');
  const [state, setState] = useState(vendor.state || '');
  const [city, setCity] = useState(vendor.city || '');
  const [email, setEmail] = useState(vendor.userEmail || vendor.Users?.[0]?.email || '');
  const [newPassword, setNewPassword] = useState('');
  const [isActive, setIsActive] = useState(vendor.isActive ?? true);
  const [plan, setPlan] = useState(getPlan(vendor.plan).key);
  const [planExpiresAt, setPlanExpiresAt] = useState(vendor.planExpiresAt || '');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogoChange = (file) => {
    setLogoFile(file);
    if (file) setLogoPreview(URL.createObjectURL(file));
  };

  // Al cambiar de país, la región anterior deja de aplicar y la lada se ajusta.
  const handleCountryChange = (code) => {
    setCountry(code);
    setDialCountry(code);
    setState('');
    setCity('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!/^[A-Za-z0-9-]+$/.test(slug)) { setMessage('El slug solo puede contener letras, números y guiones.'); return; }
    setIsSubmitting(true);

    const whatsappPhone = buildPhone(dialCountry, whatsappNumber);
    const res = await fetch(isAdmin ? `/api/admin/vendors/${vendor.id}` : `/api/vendors/${vendor.id}/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isAdmin
        ? { name, slug, whatsappPhone, country, slogan, tag1, tag2, isActive, email, newPassword, state, city, plan, planExpiresAt }
        : { name, slug, whatsappPhone, country, slogan, state, city }),
    });
    const data = await res.json();
    if (!res.ok) { setMessage(data.error || 'Error actualizando la tienda'); setIsSubmitting(false); return; }

    if (logoFile) {
      const fd = new FormData();
      fd.append('logo', logoFile);
      const upRes = await fetch(isAdmin ? `/api/admin/vendors/${vendor.id}/logo` : `/api/vendors/${vendor.id}/logo`, { method: 'POST', body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) { setMessage(upData.error || 'Tienda guardada, pero el logo falló'); setIsSubmitting(false); return; }
    }

    setMessage('Tienda actualizada correctamente');
    setLogoFile(null);
    setIsSubmitting(false);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 max-w-lg">
      {/* Logo preview + upload */}
      <div className="flex items-center gap-4">
        {logoPreview && (
          <img src={logoPreview} alt="Logo" className="w-16 h-16 rounded-xl object-cover shadow-sm flex-shrink-0" />
        )}
        <div className={F.field + ' flex-1'}>
          <label className={F.label}>Logo de la tienda</label>
          <ImageFileInput className={F.input} onChange={handleLogoChange} />
        </div>
      </div>

      {/* Tienda */}
      <div className={F.field}>
        <label className={F.label}>Nombre</label>
        <input className={F.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la tienda" required />
      </div>
      <div className={F.field}>
        <label className={F.label}>Slug</label>
        <input className={F.input} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="mi-tienda" required pattern="[A-Za-z0-9-]+" />
      </div>
      <div className={F.field}>
        <label className={F.label}>Slogan</label>
        <input className={F.input} value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="Slogan de la tienda" />
      </div>

      {/* País, región y WhatsApp */}
      <CountrySelect value={country} onChange={handleCountryChange} />
      <RegionSelect
        country={country}
        state={state}
        city={city}
        onStateChange={setState}
        onCityChange={setCity}
      />
      <WhatsappField dialCountry={dialCountry} onDialCountryChange={setDialCountry} number={whatsappNumber} onNumberChange={setWhatsappNumber} />

      {isAdmin && (<>
      {/* Tags */}
      <div className="grid grid-cols-2 gap-3">
        <div className={F.field}>
          <label className={F.label}>Tag 1</label>
          <input className={F.input} value={tag1} onChange={(e) => setTag1(e.target.value)} placeholder="Ej. belleza" />
        </div>
        <div className={F.field}>
          <label className={F.label}>Tag 2</label>
          <input className={F.input} value={tag2} onChange={(e) => setTag2(e.target.value)} placeholder="Ej. uñas" />
        </div>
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
        <input className={F.input} value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" required />
      </div>
      <div className={F.field}>
        <label className={F.label}>Nueva contraseña</label>
        <input className={F.input} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} type="password" placeholder="Dejar vacío para no cambiar" />
        <span className="text-xs text-[var(--muted)]">Cambiarla revoca las API keys de la tienda.</span>
      </div>

      <label className="flex items-center gap-2 text-sm text-[var(--text)] cursor-pointer">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded" />
        Tienda activa
      </label>
      </>)}

      <button type="submit" className="primary-button" disabled={isSubmitting}>
        {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
      </button>
      {message && <p className={F.msg(message)}>{message}</p>}
    </form>
  );
}
