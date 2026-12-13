const mongoose = require('mongoose');

// Reserva de una línea del pedido (una por sesión comprada). Nace 'pending_payment' con un plazo para pagar.
// Si el plazo vence sin pago pasa a 'expired'.
const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: { type: String, required: true, unique: true, index: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    concertId: { type: mongoose.Schema.Types.ObjectId, ref: 'Concert', required: true },
    concertTitle: { type: String, required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Variant', required: true, index: true },
    variantName: { type: String, required: true },
    performanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Performance', required: true, index: true },
    performanceSnapshot: {
      startsAt: { type: Date, required: true },
      endsAt: { type: Date, default: null },
      price: { type: Number, required: true, min: 0 }
    },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending_payment', 'confirmed', 'cancelled', 'completed', 'expired'],
      default: 'pending_payment',
      index: true
    },
    expiresAt: { type: Date, default: null }
  },
  { timestamps: true, versionKey: false }
);

bookingSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('Booking', bookingSchema, 'bookings');
