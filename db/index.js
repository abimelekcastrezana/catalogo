try {
  require('server-only');
} catch (error) {
  // Ignore in non-Next server context (scripts/tests)
}

const sequelize = require('./connection');

const Vendor = require('./models/vendor')(sequelize);
const Category = require('./models/category')(sequelize);
const Product = require('./models/product')(sequelize);
const ProductImage = require('./models/productImage')(sequelize);
const Cart = require('./models/cart')(sequelize);
const CartItem = require('./models/cartItem')(sequelize);
const User = require('./models/user')(sequelize);
const VendorLike = require('./models/vendorLike')(sequelize);
const ProductVariant = require('./models/productVariant')(sequelize);
const Order = require('./models/order')(sequelize);
const OrderItem = require('./models/orderItem')(sequelize);
const OrderStatusEvent = require('./models/orderStatusEvent')(sequelize);

const ApiKey = require('./models/apiKey')(sequelize);
const ApiAudit = require('./models/apiAudit')(sequelize);
const ApiUploadLink = require('./models/apiUploadLink')(sequelize);
const AuthToken = require('./models/authToken')(sequelize);
const AssistantConversation = require('./models/assistantConversation')(sequelize);

// Relacionamientos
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

Vendor.hasMany(User, { foreignKey: 'vendorId' });
User.belongsTo(Vendor, { foreignKey: 'vendorId' });

Vendor.hasMany(VendorLike, { foreignKey: 'vendorId' });
VendorLike.belongsTo(Vendor, { foreignKey: 'vendorId' });

Vendor.hasMany(Order, { foreignKey: 'vendorId' });
Order.belongsTo(Vendor, { foreignKey: 'vendorId' });

Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items', onDelete: 'CASCADE' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId' });

Product.hasMany(OrderItem, { foreignKey: 'productId', onDelete: 'SET NULL' });
OrderItem.belongsTo(Product, { foreignKey: 'productId' });

Order.hasMany(OrderStatusEvent, { foreignKey: 'orderId', as: 'events', onDelete: 'CASCADE' });
OrderStatusEvent.belongsTo(Order, { foreignKey: 'orderId' });

module.exports = {
  sequelize,
  Vendor,
  Category,
  Product,
  ProductImage,
  ProductVariant,
  Cart,
  CartItem,
  User,
  VendorLike,
  Order,
  OrderItem,
  OrderStatusEvent,
  ApiKey,
  ApiAudit,
  ApiUploadLink,
  AuthToken,
  AssistantConversation,
};