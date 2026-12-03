const { DataTypes } = require('sequelize');

// Renglón de un pedido: foto (snapshot) del producto al momento de pedir. No cambia si luego
// se edita o borra el producto (productId pasa a null, el resto se conserva).
module.exports = (sequelize) => {
  const OrderItem = sequelize.define('OrderItem', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    orderId: { type: DataTypes.UUID, allowNull: false },
    productId: { type: DataTypes.UUID, allowNull: true },
    name: { type: DataTypes.STRING, allowNull: false },
    sku: { type: DataTypes.STRING, allowNull: true },
    // Variante y/o presentación de mayoreo: "Chica", "Caja ×12", "Chica · Caja ×12".
    label: { type: DataTypes.STRING, allowNull: true },
    lotSize: { type: DataTypes.INTEGER, allowNull: true },
    listPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    unitPrice: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    discountPercent: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    lineTotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    tableName: 'order_items',
    timestamps: true,
  });

  return OrderItem;
};
