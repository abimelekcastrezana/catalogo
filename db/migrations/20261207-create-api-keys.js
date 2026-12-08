'use strict';

// API keys para agentes, registro de sus cambios, links de subida de fotos y quién (si fue un
// agente) hizo cada cambio de un pedido. Aditiva, idempotente (IF NOT EXISTS) y reversible.
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });

      // vendorId NULL = key de admin. CASCADE (nunca SET NULL: convertiría una key de tienda en admin).
      await run(`
        CREATE TABLE IF NOT EXISTS api_keys (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "userId" UUID NOT NULL REFERENCES users("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "vendorId" UUID REFERENCES vendors("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "name" VARCHAR(60) NOT NULL,
          "prefix" VARCHAR(20) NOT NULL,
          "hash" CHAR(64) NOT NULL,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
          "lastUsedAt" TIMESTAMP WITH TIME ZONE,
          "revokedAt" TIMESTAMP WITH TIME ZONE
        )
      `);
      await run('CREATE UNIQUE INDEX IF NOT EXISTS api_keys_hash_unique ON api_keys ("hash")');
      await run('CREATE INDEX IF NOT EXISTS api_keys_vendorId_idx ON api_keys ("vendorId")');
      await run('CREATE INDEX IF NOT EXISTS api_keys_userId_idx ON api_keys ("userId")');

      // Sin llaves foráneas: el registro se conserva aunque se borre la tienda.
      await run(`
        CREATE TABLE IF NOT EXISTS api_audit (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "actorType" VARCHAR(20) NOT NULL,
          "actorRef" VARCHAR(60) NOT NULL,
          "userId" UUID,
          "tool" VARCHAR(60) NOT NULL,
          "vendorId" UUID,
          "result" VARCHAR(40) NOT NULL,
          "requestId" VARCHAR(100),
          "resourceId" UUID,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE INDEX IF NOT EXISTS api_audit_request_idx ON api_audit ("actorRef", "tool", "requestId") WHERE "requestId" IS NOT NULL');
      await run('CREATE INDEX IF NOT EXISTS api_audit_vendorId_createdAt_idx ON api_audit ("vendorId", "createdAt" DESC)');

      await run(`
        CREATE TABLE IF NOT EXISTS api_upload_links (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "hash" CHAR(64) NOT NULL,
          "vendorId" UUID NOT NULL REFERENCES vendors("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "apiKeyId" UUID REFERENCES api_keys("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "userId" UUID,
          "target" JSONB NOT NULL,
          "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
          "usedAt" TIMESTAMP WITH TIME ZONE,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE UNIQUE INDEX IF NOT EXISTS api_upload_links_hash_unique ON api_upload_links ("hash")');

      // NULL = panel o cliente; 'api_key' o 'agent' = lo hizo un agente.
      await run('ALTER TABLE order_status_events ADD COLUMN IF NOT EXISTS "via" VARCHAR(20)');
      await run('ALTER TABLE order_status_events ADD COLUMN IF NOT EXISTS "viaLabel" VARCHAR(60)');
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('ALTER TABLE order_status_events DROP COLUMN IF EXISTS "viaLabel"');
      await run('ALTER TABLE order_status_events DROP COLUMN IF EXISTS "via"');
      await run('DROP TABLE IF EXISTS api_upload_links');
      await run('DROP TABLE IF EXISTS api_audit');
      await run('DROP TABLE IF EXISTS api_keys');
    });
  },
};
