const mongoose = require('mongoose');

// Línea del pedido: qué sesión se compró, cuántas plazas y a qué precio (el del momento de la compra)
const orderItemSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Variant', required: true, index: true },
    performanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Performance', required: true, index: true },
    quantity: { type: Number, required: true, min: 1, max: 10, validate: { validator: Number.isInteger, message: 'quantity must be an integer' } },
    price: { type: Number, required: true, min: 0 }
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('OrderItem', orderItemSchema, 'order_items');
