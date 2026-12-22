'use strict';

// Autoservicio: verificación de correo, enlaces de acceso, origen de la tienda, primeros pasos y
// asistente Tapi. Aditiva, idempotente (IF NOT EXISTS) y reversible. No cambia datos existentes:
// las cuentas y tiendas que ya existen quedan con NULL = "como siempre" (sin verificación obligatoria
// ni primeros pasos).
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });

      // NULL = correo sin verificar. Solo es obligatorio para cuentas que se registran solas.
      await run('ALTER TABLE users ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP WITH TIME ZONE');

      // Quién creó la tienda: 'self' (registro público), 'admin' (panel), 'agent' (MCP). NULL = anterior.
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "creationSource" VARCHAR(10)');
      // Primeros pasos: NULL (no aplica), 'pending', 'manual', 'assistant', 'completed', 'dismissed'.
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "onboardingStatus" VARCHAR(12)');
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "onboardingCompletedAt" TIMESTAMP WITH TIME ZONE');
      // Asistente: visible o no, y cómo lo personalizó la tienda ({ name, color, accessory }).
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "assistantEnabled" BOOLEAN NOT NULL DEFAULT TRUE');
      await run('ALTER TABLE vendors ADD COLUMN IF NOT EXISTS "assistantLook" JSONB');

      // Códigos y enlaces de un solo uso. Solo se guarda el hash, nunca el código ni el enlace.
      await run(`
        CREATE TABLE IF NOT EXISTS auth_tokens (
          "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "userId" UUID NOT NULL REFERENCES users("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "purpose" VARCHAR(20) NOT NULL,
          "hash" CHAR(64) NOT NULL,
          "attempts" INTEGER NOT NULL DEFAULT 0,
          "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
          "usedAt" TIMESTAMP WITH TIME ZONE,
          "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        )
      `);
      await run('CREATE INDEX IF NOT EXISTS auth_tokens_user_purpose_idx ON auth_tokens ("userId", "purpose")');
      await run('CREATE UNIQUE INDEX IF NOT EXISTS auth_tokens_hash_unique ON auth_tokens ("hash")');
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run('DROP TABLE IF EXISTS auth_tokens');
      for (const col of ['assistantLook', 'assistantEnabled', 'onboardingCompletedAt', 'onboardingStatus', 'creationSource']) {
        await run(`ALTER TABLE vendors DROP COLUMN IF EXISTS "${col}"`);
      }
      await run('ALTER TABLE users DROP COLUMN IF EXISTS "emailVerifiedAt"');
    });
  },
};
