const { DataTypes } = require('sequelize');

// Registro de los cambios hechos por agentes. No guarda keys ni fotos.
module.exports = (sequelize) => sequelize.define('ApiAudit', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  actorType: { type: DataTypes.STRING(20), allowNull: false },
  actorRef: { type: DataTypes.STRING(60), allowNull: false },
  userId: { type: DataTypes.UUID, allowNull: true },
  tool: { type: DataTypes.STRING(60), allowNull: false },
  vendorId: { type: DataTypes.UUID, allowNull: true },
  result: { type: DataTypes.STRING(40), allowNull: false },
  requestId: { type: DataTypes.STRING(100), allowNull: true },
  resourceId: { type: DataTypes.UUID, allowNull: true },
}, { tableName: 'api_audit', updatedAt: false });
