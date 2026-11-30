"use client";

import { useState } from "react";
import * as F from "@/app/lib/form-styles";
import RegionSelect from "@/app/components/RegionSelect";
import ImageFileInput from '@/app/components/ImageFileInput';
import { CountrySelect, WhatsappField } from '@/app/components/CountryFields';
import { DEFAULT_COUNTRY, buildPhone, splitPhone } from '@/app/lib/countries';

export default function ConfigForm({ vendor }) {
  const [name, setName] = useState(vendor.name || "");
  const [slug, setSlug] = useState(vendor.slug || "");
  const initialCountry = vendor.country || DEFAULT_COUNTRY;
  const [country, setCountry] = useState(initialCountry);
  const [dialCountry, setDialCountry] = useState(() => splitPhone(vendor.whatsappPhone, initialCountry).dialCountry);
  const [whatsappNumber, setWhatsappNumber] = useState(() => splitPhone(vendor.whatsappPhone, initialCountry).number);
  const [slogan, setSlogan] = useState(vendor.slogan || "");
  const [state, setState] = useState(vendor.state || "");
  const [city, setCity] = useState(vendor.city || "");
  const [message, setMessage] = useState("");
  const [logoUrl, setLogoUrl] = useState(vendor.logoUrl || "");
  const [uploading, setUploading] = useState(false);
  const [logoMessage, setLogoMessage] = useState("");

  // Al cambiar de país, la región anterior deja de aplicar y la lada se ajusta.
  const handleCountryChange = (code) => {
    setCountry(code);
    setDialCountry(code);
    setState('');
    setCity('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullWhatsappPhone = buildPhone(dialCountry, whatsappNumber);

    const response = await fetch(`/api/vendors/${vendor.id}/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug, whatsappPhone: fullWhatsappPhone, slogan, country, state, city }),
    });

    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error || "No se pudo actualizar");
      return;
    }

    setMessage("Configuración actualizada exitosamente.");
  };

  const handleLogoUpload = async (file) => {
    if (!file) return;

    setUploading(true);
    setLogoMessage("");

    const formData = new FormData();
    formData.append("logo", file);

    try {
      const response = await fetch(`/api/vendors/${vendor.id}/logo`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        setLogoMessage(data.error || "Error al subir el logo");
        return;
      }

      setLogoUrl(data.vendor.logoUrl);
      setLogoMessage("Logo actualizado exitosamente");
    } catch (error) {
      console.error("Logo upload error:", error);
      setLogoMessage("Error al subir el logo");
    } finally {
      setUploading(false);
    }
  };

  const displayLogoUrl = logoUrl?.startsWith("/")
    ? `/api/uploads${logoUrl.replace(/^\/uploads\/?/, "/")}`
    : logoUrl;

  return (
    <div>
      <h2 className="text-xl font-semibold text-[var(--text)] mb-4">Editar configuración</h2>
      <div className="grid gap-8 md:grid-cols-[1fr_160px] items-start">
        <form onSubmit={handleSubmit} className="grid gap-4 max-w-lg">
          {/* Logo preview inline (igual que EditVendorForm) */}
          <div className="flex items-center gap-4">
            {displayLogoUrl && (
              <img src={displayLogoUrl} alt="Logo" className="w-16 h-16 rounded-xl object-cover shadow-sm flex-shrink-0" />
            )}
            <div className={F.field + ' flex-1'}>
              <label htmlFor="logo-input" className={F.label}>Logo de tienda</label>
              <ImageFileInput id="logo-input" onChange={handleLogoUpload} disabled={uploading}
                className="input text-xs py-2 cursor-pointer disabled:cursor-not-allowed" />
              {logoMessage && <p className={`text-xs ${F.msg(logoMessage)}`}>{logoMessage}</p>}
            </div>
          </div>

          <div className={F.field}>
            <label className={F.label}>Nombre</label>
            <input className={F.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de tu tienda" required />
          </div>
          <div className={F.field}>
            <label className={F.label}>Slug (URL pública)</label>
            <input className={F.input} value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="mi-tienda" required />
          </div>
          <div className={F.field}>
            <label className={F.label}>Slogan</label>
            <input className={F.input} value={slogan} onChange={(e) => setSlogan(e.target.value)} placeholder="Slogan de tu tienda" />
          </div>
          <CountrySelect value={country} onChange={handleCountryChange} />
          <RegionSelect
            country={country}
            state={state}
            city={city}
            onStateChange={setState}
            onCityChange={setCity}
          />
          <WhatsappField dialCountry={dialCountry} onDialCountryChange={setDialCountry} number={whatsappNumber} onNumberChange={setWhatsappNumber} />
          <button type="submit" className="primary-button">Guardar cambios</button>
          {message && <p className={F.msg(message)}>{message}</p>}
        </form>
      </div>
    </div>
  );
}
