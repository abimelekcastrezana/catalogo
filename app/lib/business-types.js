// Giros de negocio de TiendaTap: lista cerrada para el directorio de la home, el panel, Tapi y los agentes.
// Puro (servidor y cliente). La clave se guarda en vendors."businessType"; no cambiar una clave ya
// usada (habría que migrar los datos). "Giro" en la interfaz para no confundirlo con las categorías
// de productos de cada tienda.
//   - label: corto, para filtros y tarjetas.
//   - description: ejemplos, para el selector del panel, Tapi y llms.txt.
//   - schemaType: tipo de schema.org de la página de la tienda.
export const BUSINESS_TYPES = [
  { key: 'comida', label: 'Comida', description: 'Restaurantes, taquerías, antojitos, mariscos, pizzas, comida para llevar', schemaType: 'FoodEstablishment' },
  { key: 'postres-bebidas', label: 'Postres y bebidas', description: 'Pasteles, panadería, cafeterías, frappés, jugos, paletas', schemaType: 'FoodEstablishment' },
  { key: 'abarrotes', label: 'Abarrotes', description: 'Abarrotes, despensa, carnes, frutas y verduras, dulcerías', schemaType: 'GroceryStore' },
  { key: 'belleza', label: 'Belleza', description: 'Maquillaje, uñas, spa, barbería, cosméticos, depilación', schemaType: 'HealthAndBeautyBusiness' },
  { key: 'salud', label: 'Salud y bienestar', description: 'Farmacias, ópticas, suplementos, consultorios, productos médicos', schemaType: 'MedicalBusiness' },
  { key: 'moda', label: 'Ropa y accesorios', description: 'Ropa, calzado, sombreros, bolsas, joyería, boutiques', schemaType: 'ClothingStore' },
  { key: 'flores-regalos', label: 'Flores y regalos', description: 'Florerías, arreglos, regalos, recuerdos, artesanías', schemaType: 'Florist' },
  { key: 'fiestas', label: 'Fiestas y eventos', description: 'Artículos para fiesta, decoración de eventos, renta de mobiliario, espectáculos', schemaType: 'Store' },
  { key: 'hogar', label: 'Hogar', description: 'Decoración, muebles, limpieza, cocina, ferretería', schemaType: 'HomeGoodsStore' },
  { key: 'juguetes', label: 'Juguetes y entretenimiento', description: 'Juguetes, videojuegos, streaming, hobbies, deportes', schemaType: 'ToyStore' },
  { key: 'servicios', label: 'Servicios', description: 'Trámites, viajes, reparaciones, clases, servicios profesionales', schemaType: 'ProfessionalService' },
  { key: 'mayoreo', label: 'Mayoreo e industria', description: 'Distribuidoras, refacciones, equipo industrial, venta al mayoreo', schemaType: 'WholesaleStore' },
  { key: 'otro', label: 'Otro', description: 'Lo que no entra en los demás', schemaType: 'Store' },
];

export const BUSINESS_TYPE_KEYS = BUSINESS_TYPES.map((t) => t.key);

export function isBusinessType(key) {
  return BUSINESS_TYPE_KEYS.includes(key);
}

export function getBusinessType(key) {
  return BUSINESS_TYPES.find((t) => t.key === key) || null;
}
