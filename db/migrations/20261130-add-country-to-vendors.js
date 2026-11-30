'use strict';

// Ladas que ofrecían los formularios antes de esta migración (además de +52).
const PREVIOUS_DIALS = {
  '+598': 'UY', '+57': 'CO', '+56': 'CL', '+55': 'BR', '+54': 'AR',
  '+51': 'PE', '+44': 'GB', '+34': 'ES', '+1': 'US',
};

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // País de la tienda (ISO 3166-1 alfa-2). Las tiendas existentes quedan en México.
      await queryInterface.addColumn('vendors', 'country', {
        type: Sequelize.STRING(2),
        allowNull: false,
        defaultValue: 'MX',
      }, { transaction });

      // Excepción: tiendas sin estado (los estados eran solo de México) y con lada extranjera.
      for (const [dial, country] of Object.entries(PREVIOUS_DIALS)) {
        await queryInterface.sequelize.query(
          `UPDATE vendors SET country = :country
            WHERE COALESCE(state, '') = '' AND "whatsappPhone" LIKE :prefix`,
          { replacements: { country, prefix: `${dial}%` }, transaction },
        );
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('vendors', 'country');
  },
};
