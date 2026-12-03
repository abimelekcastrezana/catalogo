'use strict';

// Pedidos de clientes (se guardan al pulsar "Finalizar pedido por WhatsApp").
// Solo crea tablas nuevas: aditiva e idempotente (IF NOT EXISTS) y reversible (down).
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });

      await run(`
        CREATE TABLE IF NOT EXISTS orders (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "vendorId" UUID NOT NULL REFERENCES vendors("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "number" INTEGER NOT NULL,
          "status" VARCHAR(20) NOT NULL DEFAULT 'nuevo',
          "customerName" VARCHAR(120),
          "customerPhone" VARCHAR(30),
          "address" VARCHAR(300),
          "addressRef" VARCHAR(300),
          "note" VARCHAR(500),
          "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
          "savings" DECIMAL(12,2) NOT NULL DEFAULT 0,
          "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
          "source" VARCHAR(20) NOT NULL DEFAULT 'whatsapp',
          "vendorNote" VARCHAR(2000),
          "clientOrderId" UUID NOT NULL,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE UNIQUE INDEX IF NOT EXISTS orders_vendorId_number_unique ON orders ("vendorId", "number")');
      await run('CREATE UNIQUE INDEX IF NOT EXISTS orders_vendorId_clientOrderId_unique ON orders ("vendorId", "clientOrderId")');
      await run('CREATE INDEX IF NOT EXISTS orders_vendorId_status_createdAt_idx ON orders ("vendorId", "status", "createdAt" DESC)');
      await run('CREATE INDEX IF NOT EXISTS orders_vendorId_createdAt_idx ON orders ("vendorId", "createdAt" DESC)');

      await run(`
        CREATE TABLE IF NOT EXISTS order_items (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "orderId" UUID NOT NULL REFERENCES orders("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "productId" UUID REFERENCES products("id") ON UPDATE CASCADE ON DELETE SET NULL,
          "name" VARCHAR(255) NOT NULL,
          "sku" VARCHAR(255),
          "label" VARCHAR(255),
          "lotSize" INTEGER,
          "listPrice" DECIMAL(12,2) NOT NULL,
          "unitPrice" DECIMAL(12,2) NOT NULL,
          "discountPercent" DECIMAL(5,2),
          "quantity" INTEGER NOT NULL,
          "lineTotal" DECIMAL(12,2) NOT NULL,
          "position" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
          "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE INDEX IF NOT EXISTS order_items_orderId_idx ON order_items ("orderId")');

      await run(`
        CREATE TABLE IF NOT EXISTS order_status_events (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "orderId" UUID NOT NULL REFERENCES orders("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "fromStatus" VARCHAR(20),
          "toStatus" VARCHAR(20) NOT NULL,
          "note" VARCHAR(500),
          "changedBy" UUID,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE INDEX IF NOT EXISTS order_status_events_orderId_idx ON order_status_events ("orderId", "createdAt")');
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE IF EXISTS order_status_events');
      await run('DROP TABLE IF EXISTS order_items');
      await run('DROP TABLE IF EXISTS orders');
    });
  },
};
