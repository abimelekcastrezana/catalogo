import db from '@/db/index.js';
import { Op } from 'sequelize';
import HomeHero from '@/app/components/home/HomeHero';
import StoreDirectory from '@/app/components/home/StoreDirectory';
import PublicTapi from '@/app/components/home/PublicTapi';
import { Opportunity, TapiFeatures, OrdersShowcase, HowItWorks, PlansStrip, HomeFaq, FinalCta } from '@/app/components/home/HomeSections';
import JsonLd from '@/app/components/JsonLd';
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, SITE_LOGO, HIDDEN_SLUGS } from '@/app/lib/site';
import { isCountryCode, countryName } from '@/app/lib/countries';
import { MX_STATES } from '@/app/lib/mx-regions';
import { BUSINESS_TYPES, getBusinessType } from '@/app/lib/business-types';
import { PLANS, VIDEO_PACK, VIDEO_PACK_SUMMARY } from '@/app/lib/plans';
import { HOME_FAQ } from '@/app/lib/home-faq';
import { HAS_PHOTO_SQL, directoryExtras, featuredStore } from '@/lib/services/directoryService';

// 8 = dos filas en escritorio: en una página para vendedores el directorio es prueba social, no el centro.
const PAGE_SIZE = 8;

export const metadata = {
  alternates: { canonical: '/' },
};

const plain = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function structuredData({ vendors }) {
  const { free, go } = PLANS;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}${SITE_LOGO}`,
      description: SITE_DESCRIPTION,
      areaServed: 'MX',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
      inLanguage: 'es-MX',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${SITE_URL}/?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    // La plataforma como producto, con sus planes: es lo que responden buscadores y asistentes de IA.
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'es-MX',
      description: SITE_DESCRIPTION,
      featureList: [
        'Catálogo en línea con enlace propio y código QR',
        'Pedidos directo al WhatsApp del negocio',
        'Asistente con inteligencia artificial (Tapi) que crea productos y guía la configuración',
        'Directorio de tiendas por giro y estado',
      ],
      offers: [
        { '@type': 'Offer', name: `Plan ${free.label}`, price: '0', priceCurrency: 'MXN', description: `Hasta ${free.maxProducts} productos` },
        { '@type': 'Offer', name: `Plan ${go.label}`, price: String(go.priceMxn), priceCurrency: 'MXN', description: 'Productos sin límite, categorías, variantes y tablero de pedidos. Pago mensual.' },
        { '@type': 'Offer', name: 'Video de tu tienda', price: String(VIDEO_PACK.priceMxn), priceCurrency: 'MXN', description: `Opcional, pago único: ${VIDEO_PACK_SUMMARY}.` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: HOME_FAQ.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Tiendas en TiendaTap',
      itemListElement: vendors.map((v, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${SITE_URL}/${v.slug}`,
        name: v.name,
      })),
    },
  ];
}

export default async function HomePage({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const search = (resolvedSearchParams?.search || '').trim().toLowerCase();
  const region = (resolvedSearchParams?.region || '').trim().toLowerCase();
  const businessType = getBusinessType(resolvedSearchParams?.giro)?.key || '';

  const requestedCountry = (resolvedSearchParams?.country || '').trim().toUpperCase();
  const country = isCountryCode(requestedCountry) ? requestedCountry : '';

  const rawPage = parseInt(resolvedSearchParams?.page ?? '1', 10);
  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : Math.min(rawPage, 50);

  // Las tiendas de demostración ("DEMO" en el nombre, para prospectos) no salen en el directorio;
  // siguen abiertas con su enlace. Al quitarles "DEMO" aparecen solas.
  const visible = { isActive: true, slug: { [Op.notIn]: HIDDEN_SLUGS }, name: { [Op.notILike]: '%demo%' } };
  const where = { ...visible };
  if (country) where.country = country;
  if (businessType) where.businessType = businessType;

  const and = [];
  if (search) {
    // "comida", "pasteles", "uñas"…: también encuentra las tiendas de ese giro.
    const typeKeys = BUSINESS_TYPES
      .filter((t) => plain(`${t.label} ${t.description}`).includes(plain(search)))
      .map((t) => t.key);
    and.push({
      [Op.or]: [
        { name: { [Op.iLike]: `%${search}%` } },
        { slug: { [Op.iLike]: `%${search}%` } },
        { slogan: { [Op.iLike]: `%${search}%` } },
        { tag1: { [Op.iLike]: `%${search}%` } },
        { tag2: { [Op.iLike]: `%${search}%` } },
        { state: { [Op.iLike]: `%${search}%` } },
        { city: { [Op.iLike]: `%${search}%` } },
        ...(typeKeys.length ? [{ businessType: { [Op.in]: typeKeys } }] : []),
      ],
    });
  }
  if (region) {
    and.push({ [Op.or]: [{ state: { [Op.iLike]: `%${region}%` } }, { city: { [Op.iLike]: `%${region}%` } }] });
  }
  if (and.length) where[Op.and] = and;

  // "Cargar más": cada página trae todo lo anterior + PAGE_SIZE, así el botón solo cambia ?page=
  // En línea primero, luego las que tienen fotos (se ven mejor) y luego las más recientes.
  const [{ rows, count: total }, allRows, featured] = await Promise.all([
    db.Vendor.findAndCountAll({
      where,
      attributes: ['id', 'name', 'slug', 'logoUrl', 'slogan', 'businessType', 'isOnline', 'country', 'state', 'city', 'plan'],
      order: [['isOnline', 'DESC'], [db.sequelize.literal(HAS_PHOTO_SQL), 'DESC'], ['createdAt', 'DESC']],
      limit: page * PAGE_SIZE,
    }),
    // Todas las tiendas visibles: para los filtros (solo giros y estados que tienen tiendas).
    db.Vendor.findAll({ attributes: ['name', 'businessType', 'country', 'state'], where: visible, raw: true }),
    featuredStore(),
  ]);

  const extras = await directoryExtras(rows);
  const vendors = rows.map((v) => {
    const { plan, ...rest } = v.get({ plain: true });
    return { ...rest, cover: extras[v.id]?.cover || null, products: extras[v.id]?.products || 0 };
  });

  const typeCount = new Map();
  for (const r of allRows) if (r.businessType) typeCount.set(r.businessType, (typeCount.get(r.businessType) || 0) + 1);
  const businessTypes = BUSINESS_TYPES
    .filter((t) => typeCount.has(t.key) && t.key !== 'otro')
    .sort((a, b) => typeCount.get(b.key) - typeCount.get(a.key))
    .map((t) => ({ key: t.key, label: t.label, count: typeCount.get(t.key) }));

  // Filtros de lugar: solo países y estados con tiendas (un estado vacío solo da "no encontramos").
  const countries = [...new Set(allRows.map((v) => v.country))]
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const placeRows = country ? allRows.filter((v) => v.country === country) : allRows;
  const usedStates = new Set(placeRows.map((v) => (v.state || '').trim()).filter(Boolean));
  const states = [
    ...MX_STATES.filter((s) => usedStates.has(s)),
    ...[...usedStates].filter((s) => !MX_STATES.includes(s)).sort((a, b) => a.localeCompare(b, 'es')),
  ];

  const realStoreCount = allRows.length;

  const whatsappPhone = (process.env.CONTACT_WHATSAPP || '').replace(/[^0-9+]/g, '').replace(/^\+/, '');

  return (
    <>
      <JsonLd data={structuredData({ vendors })} />
      <main className="mx-auto max-w-[1200px] space-y-14 px-4 py-6 sm:space-y-20 sm:px-6 sm:py-12">
        <HomeHero storeCount={realStoreCount} />
        <Opportunity />
        <TapiFeatures />
        <OrdersShowcase featured={featured} />
        <HowItWorks />
        <StoreDirectory
          vendors={vendors}
          total={total}
          page={page}
          businessTypes={businessTypes}
          businessType={businessType}
          search={search}
          region={region}
          country={country}
          countries={countries}
          states={states}
        />
        <PlansStrip />
        <HomeFaq />
        <FinalCta whatsappPhone={whatsappPhone} />
      </main>
      <PublicTapi whatsappPhone={whatsappPhone} />
    </>
  );
}
