'use strict';

// Uso semanal de Tapi por tienda (mensajes del panel), para el límite por plan. Aditiva y reversible.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      CREATE TABLE IF NOT EXISTS assistant_usage (
        "vendorId" UUID NOT NULL REFERENCES vendors("id") ON UPDATE CASCADE ON DELETE CASCADE,
        "weekStart" DATE NOT NULL,
        "messages" INTEGER NOT NULL DEFAULT 0,
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        PRIMARY KEY ("vendorId", "weekStart")
      )
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query('DROP TABLE IF EXISTS assistant_usage');
  },
};
