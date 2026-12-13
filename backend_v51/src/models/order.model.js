const mongoose = require('mongoose');

// Pedido de un cliente. Nace 'pending' y pasa a 'paid' cuando el pago se confirma.
// idempotencyKey evita crear dos pedidos si el mismo clic llega dos veces.
const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    idempotencyKey: { type: String, trim: true, maxlength: 128 },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'cancelled'], default: 'pending', index: true }
  },
  { timestamps: true, versionKey: false }
);

orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Order', orderSchema, 'orders');
