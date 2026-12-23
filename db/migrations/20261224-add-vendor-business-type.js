'use strict';

// Giro de la tienda (lista cerrada en app/lib/business-types.js) para el directorio de la home.
// Las tiendas existentes reciben un giro adivinado por su nombre, frase y tags; si nada coincide
// quedan sin giro y el vendedor (o el admin) lo elige en el panel. Aditiva y reversible.

// En orden: gana la primera regla que coincida (postres antes que comida, abarrotes antes que todo).
const RULES = [
  ['abarrotes', /\b(abarrote|despensa|carnes frias|frutos|fruteria|verduras|dulceria|cremeria|miscelanea)/],
  ['postres-bebidas', /\b(postre|pastel|dulce\b|reposter|panader|cafeteria|cafe\b|frappe|crepa|jugo|licuado|paleta|helad|nieve|bebida|cupcake|galleta)/],
  ['comida', /\b(taco|taquer|restaurant|comida|antojit|sushi|pizza|empanada|birria|carnita|marisco|aguachil|cenadur|cocina|cucina|hamburgues|alitas|tamal|torta|pozole|carbon|delicias|sabor|food\b|cochinita)/],
  ['belleza', /\b(belleza|beauty|makeup|maquilla|spa\b|unas\b|nail|barber|cosmet|depila|pestana|salon)/],
  ['salud', /\b(farmac|oftalm|optica|medic|salud|bienestar|podo|suplement|dental|clinic)/],
  ['moda', /\b(ropa|boutique|moda\b|calzado|zapat|hats?\b|boots?\b|sombrer|bolsa|joyer|playera)/],
  ['flores-regalos', /\b(flor|regal|recuerdo|religios|artesan|arreglo)/],
  ['fiestas', /\b(fiesta|evento|decorad|globo|pinata|teatr|banquete)/],
  ['hogar', /\b(hogar|mueble|limpieza|ferreter)/],
  ['juguetes', /\b(juguet|entretenimiento|gelsoft|airsoft|videojueg)/],
  ['servicios', /\b(tramite|travel|tour|viaje|servicio|reparac|clases)/],
  ['mayoreo', /\b(distribuidor|mayoreo|industrial|refaccion|automotriz)/],
];

const plain = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function guessBusinessType(vendor) {
  const text = plain([vendor.tag1, vendor.tag2, vendor.name, vendor.slogan].filter(Boolean).join(' '));
  return RULES.find(([, re]) => re.test(text))?.[0] || null;
}

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql, replacements) => queryInterface.sequelize.query(sql, { transaction, replacements });
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "businessType" VARCHAR(40)');
      await run('CREATE INDEX IF NOT EXISTS vendors_business_type ON vendors ("businessType")');
      const [vendors] = await run('SELECT id, name, slogan, tag1, tag2 FROM vendors WHERE "businessType" IS NULL');
      for (const v of vendors) {
        const key = guessBusinessType(v);
        if (key) await run('UPDATE vendors SET "businessType" = :key WHERE id = :id', { key, id: v.id });
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query('DROP INDEX IF EXISTS vendors_business_type', { transaction });
      await queryInterface.sequelize.query('ALTER TABLE vendors DROP COLUMN IF EXISTS "businessType"', { transaction });
    });
  },

  guessBusinessType,
};
