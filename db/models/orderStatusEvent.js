const { DataTypes } = require('sequelize');

// Historial de cambios de estado de un pedido (el primer evento es la creación: fromStatus null).
module.exports = (sequelize) => {
  const OrderStatusEvent = sequelize.define('OrderStatusEvent', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    orderId: { type: DataTypes.UUID, allowNull: false },
    fromStatus: { type: DataTypes.STRING(20), allowNull: true },
    toStatus: { type: DataTypes.STRING(20), allowNull: false },
    // 'status' = cambio de estado; 'edited' = el cliente editó el pedido.
    kind: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'status' },
    note: { type: DataTypes.STRING(500), allowNull: true },
    // users.id de quien cambió el estado; null = el sistema (creación del pedido).
    changedBy: { type: DataTypes.UUID, allowNull: true },
    // null = panel o cliente; 'api_key' | 'agent' = lo hizo un agente (viaLabel: nombre de la key).
    via: { type: DataTypes.STRING(20), allowNull: true },
    viaLabel: { type: DataTypes.STRING(60), allowNull: true },
  }, {
    tableName: 'order_status_events',
    updatedAt: false,
  });

  return OrderStatusEvent;
};
