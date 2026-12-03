'use strict';

// "Nombre del pedido" opcional que pone el cliente (p. ej. "Cena del viernes") para distinguir
// varios pedidos suyos. Aditiva, idempotente (IF NOT EXISTS) y reversible.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS "label" VARCHAR(80)');
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('ALTER TABLE orders DROP COLUMN IF EXISTS "label"');
  },
};
