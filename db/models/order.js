const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Order = sequelize.define('Order', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    vendorId: { type: DataTypes.UUID, allowNull: false },
    // Consecutivo por tienda (único con vendorId). Se asigna en orderService bajo un lock.
    number: { type: DataTypes.INTEGER, allowNull: false },
    // nuevo | confirmado | preparando | listo | entregado | cancelado (app/lib/order-status.js)
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'nuevo' },
    customerName: { type: DataTypes.STRING(120), allowNull: true },
    customerPhone: { type: DataTypes.STRING(30), allowNull: true },
    // Nombre del pedido que pone el cliente (opcional), solo para distinguirlo; no identifica ni autoriza.
    label: { type: DataTypes.STRING(80), allowNull: true },
    address: { type: DataTypes.STRING(300), allowNull: true },
    addressRef: { type: DataTypes.STRING(300), allowNull: true },
    note: { type: DataTypes.STRING(500), allowNull: true },
    subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    savings: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
    source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'whatsapp' },
    // Nota interna del vendedor (el cliente no la ve).
    vendorNote: { type: DataTypes.STRING(2000), allowNull: true },
    // UUID de idempotencia generado por el cliente; único por tienda.
    clientOrderId: { type: DataTypes.UUID, allowNull: false },
    // Ediciones hechas por el cliente (tope en app/lib/orders.js) y la fecha de la última.
    editCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastEditedAt: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'orders',
    timestamps: true,
  });

  return Order;
};
