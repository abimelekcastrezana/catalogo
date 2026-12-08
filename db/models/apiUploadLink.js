const { DataTypes } = require('sequelize');

// Link temporal de un solo uso para subir una foto desde el celular.
module.exports = (sequelize) => sequelize.define('ApiUploadLink', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  hash: { type: DataTypes.CHAR(64), allowNull: false },
  vendorId: { type: DataTypes.UUID, allowNull: false },
  apiKeyId: { type: DataTypes.UUID, allowNull: true },
  userId: { type: DataTypes.UUID, allowNull: true },
  target: { type: DataTypes.JSONB, allowNull: false },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  usedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'api_upload_links', updatedAt: false });
