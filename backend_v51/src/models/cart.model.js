const mongoose = require('mongoose');

// Carrito de un cliente: una fila por usuario.
// totalItems guarda cuántas entradas tiene dentro.
// version sube en 1 cada vez que el carrito cambia; sirve para detectar cambios hechos a la vez (concurrencia).
const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    totalItems: { type: Number, default: 0, min: 0 },
    version: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Cart', cartSchema, 'carts');
