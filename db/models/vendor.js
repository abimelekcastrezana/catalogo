const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Vendor = sequelize.define('Vendor', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    slug: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    logoUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    whatsappPhone: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    slogan: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    tag1: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    tag2: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    // Giro del negocio (clave de app/lib/business-types.js) para el directorio de la home.
    businessType: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    cardColor: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    backgroundColor: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    isOnline: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    // País de la tienda, ISO 3166-1 alfa-2 (lista en app/lib/countries.js).
    country: {
      type: DataTypes.STRING(2),
      allowNull: false,
      defaultValue: 'MX',
    },
    state: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    // Plan de suscripción: free | go | max (max ya no se vende) (límites en app/lib/plans.js).
    plan: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'free',
      validate: { isIn: [['free', 'go', 'max']] },
    },
    // Vencimiento de la suscripción (Go mensual, Max anual). Free no vence: null.
    planExpiresAt: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    // Quién creó la tienda: 'self', 'admin' o 'agent'. NULL = tienda anterior al autoservicio.
    creationSource: {
      type: DataTypes.STRING(10),
      allowNull: true,
      validate: { isIn: [['self', 'admin', 'agent']] },
    },
    // Primeros pasos: NULL (no aplica), 'pending', 'manual', 'assistant', 'completed', 'dismissed'.
    onboardingStatus: {
      type: DataTypes.STRING(12),
      allowNull: true,
      validate: { isIn: [['pending', 'manual', 'assistant', 'completed', 'dismissed']] },
    },
    onboardingCompletedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Asistente Tapi: visible o no, y su personalización ({ name, color, accessory }).
    assistantEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    assistantLook: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    // Lo que Tapi aprendió de la tienda (giro, tono). Texto corto.
    assistantNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'vendors',
    timestamps: true,
  });

  return Vendor;
};