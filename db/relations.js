const { Vendor, Category, Product, ProductImage, ProductVariant, Cart, CartItem, Order, OrderItem, OrderStatusEvent } = require('./index');

Vendor.hasMany(Category, { foreignKey: 'vendorId' });
Category.belongsTo(Vendor, { foreignKey: 'vendorId' });

Vendor.hasMany(Product, { foreignKey: 'vendorId' });
Product.belongsTo(Vendor, { foreignKey: 'vendorId' });

Category.hasMany(Product, { foreignKey: 'categoryId' });
Product.belongsTo(Category, { foreignKey: 'categoryId' });

Product.hasMany(ProductImage, { foreignKey: 'productId' });
ProductImage.belongsTo(Product, { foreignKey: 'productId' });

Product.hasMany(ProductVariant, { foreignKey: 'productId' });
ProductVariant.belongsTo(Product, { foreignKey: 'productId' });

Vendor.hasMany(Cart, { foreignKey: 'vendorId' });
Cart.belongsTo(Vendor, { foreignKey: 'vendorId' });

Cart.hasMany(CartItem, { foreignKey: 'cartId' });
CartItem.belongsTo(Cart, { foreignKey: 'cartId' });

Product.hasMany(CartItem, { foreignKey: 'productId' });
CartItem.belongsTo(Product, { foreignKey: 'productId' });

Vendor.hasMany(Order, { foreignKey: 'vendorId' });
Order.belongsTo(Vendor, { foreignKey: 'vendorId' });

Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items', onDelete: 'CASCADE' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId' });

Product.hasMany(OrderItem, { foreignKey: 'productId', onDelete: 'SET NULL' });
OrderItem.belongsTo(Product, { foreignKey: 'productId' });

Order.hasMany(OrderStatusEvent, { foreignKey: 'orderId', as: 'events', onDelete: 'CASCADE' });
OrderStatusEvent.belongsTo(Order, { foreignKey: 'orderId' });

module.exports = {
  Vendor,
  Category,
  Product,
  ProductImage,
  ProductVariant,
  Cart,
  CartItem,
  Order,
  OrderItem,
  OrderStatusEvent,
};