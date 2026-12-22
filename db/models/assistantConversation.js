const { DataTypes } = require('sequelize');

// La plática con Tapi de una tienda (una por tienda). Solo los últimos mensajes, ya limpios.
module.exports = (sequelize) => sequelize.define('AssistantConversation', {
  vendorId: { type: DataTypes.UUID, primaryKey: true },
  messages: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
}, { tableName: 'assistant_conversations', createdAt: false });
