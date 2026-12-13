const mongoose = require('mongoose');

// Cobro de un pedido. Nace 'pending'; 'paid' cuando el proveedor confirma el pago; 'failed' si el pedido caduca.
// transactionId es el id de la transacción del proveedor (Stripe). Es único para no procesar dos veces el mismo cobro.
const paymentSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true
    },
    method: { type: String, enum: ['credit_card', 'debit_card', 'paypal', 'stripe', 'cash'], default: 'stripe' },
    transactionId: { type: String, default: null },
    errorMessage: { type: String, default: null },
    // Stripe: un único PaymentIntent por pedido y la clave que se usa al crearlo (idempotencia)
    stripePaymentIntentId: { type: String, default: null },
    idempotencyKey: { type: String, default: null }
  },
  { timestamps: true, versionKey: false }
);

paymentSchema.index({ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } });

paymentSchema.index({ stripePaymentIntentId: 1 }, { unique: true, partialFilterExpression: { stripePaymentIntentId: { $type: 'string' } } });

module.exports = mongoose.model('Payment', paymentSchema, 'payments');
