const mongoose = require('mongoose');

// Una línea del carrito: un tipo de entrada (variante) de una sesión y cuántas entradas se quieren.
const cartItemSchema = new mongoose.Schema(
  {
    cart: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart', required: true },
    variant: { type: mongoose.Schema.Types.ObjectId, ref: 'Variant', required: true },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
      validate: { validator: Number.isInteger, message: 'quantity must be an integer' }
    }
  },
  { timestamps: true, versionKey: false }
);

// Una misma entrada solo puede aparecer una vez en cada carrito (si se repite, sube la cantidad)
cartItemSchema.index({ cart: 1, variant: 1 }, { unique: true });

module.exports = mongoose.model('CartItem', cartItemSchema, 'cartItems');
