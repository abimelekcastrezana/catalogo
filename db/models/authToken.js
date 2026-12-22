const { DataTypes } = require('sequelize');

// Código de verificación o enlace de un solo uso (verificar correo, entrar, cambiar contraseña).
// Solo se guarda el hash.
module.exports = (sequelize) => sequelize.define('AuthToken', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  purpose: { type: DataTypes.STRING(20), allowNull: false },
  hash: { type: DataTypes.CHAR(64), allowNull: false },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  usedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'auth_tokens', updatedAt: false });
