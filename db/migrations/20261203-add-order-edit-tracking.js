'use strict';

// Edición de pedidos por el cliente: cuántas veces y cuándo se editó, y el tipo de cada evento del
// historial ('status' = cambio de estado, 'edited' = editado por el cliente).
// Aditiva, idempotente (IF NOT EXISTS) y reversible.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE orders ADD COLUMN IF NOT EXISTS "editCount" INTEGER NOT NULL DEFAULT 0');
      await run('ALTER TABLE orders ADD COLUMN IF NOT EXISTS "lastEditedAt" TIMESTAMP WITH TIME ZONE');
      await run(`ALTER TABLE order_status_events ADD COLUMN IF NOT EXISTS "kind" VARCHAR(20) NOT NULL DEFAULT 'status'`);
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE order_status_events DROP COLUMN IF EXISTS "kind"');
      await run('ALTER TABLE orders DROP COLUMN IF EXISTS "lastEditedAt"');
      await run('ALTER TABLE orders DROP COLUMN IF EXISTS "editCount"');
    });
  },
};
