const { DataTypes } = require('sequelize');

// API key de un agente. Solo se guarda el hash SHA-256. vendorId null = key de admin.
module.exports = (sequelize) => sequelize.define('ApiKey', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  vendorId: { type: DataTypes.UUID, allowNull: true },
  name: { type: DataTypes.STRING(60), allowNull: false },
  prefix: { type: DataTypes.STRING(20), allowNull: false },
  hash: { type: DataTypes.CHAR(64), allowNull: false },
  lastUsedAt: { type: DataTypes.DATE, allowNull: true },
  revokedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'api_keys', updatedAt: false });
