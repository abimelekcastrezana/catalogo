'use strict';

// Memoria de Tapi dentro de TiendaTap: la plática por tienda (para seguirla desde otro teléfono) y
// unas notas cortas que Tapi aprende de la tienda (giro, tono). Aditiva y reversible.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "assistantNotes" TEXT');
      await run(`
        CREATE TABLE IF NOT EXISTS assistant_conversations (
          "vendorId" UUID PRIMARY KEY REFERENCES vendors("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "messages" JSONB NOT NULL DEFAULT '[]'::jsonb,
          "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE IF EXISTS assistant_conversations');
      await run('ALTER TABLE vendors DROP COLUMN IF EXISTS "assistantNotes"');
    });
  },
};
