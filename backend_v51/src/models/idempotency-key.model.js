const mongoose = require('mongoose');

// Recibo de una petición con cabecera Idempotency-Key.
// Guarda la respuesta para que repetir la misma acción no la vuelva a ejecutar.
const idempotencyKeySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true, trim: true, maxlength: 255 },
    requestHash: { type: String, required: true },
    status: { type: String, enum: ['processing', 'completed'], default: 'processing' },
    responseStatus: { type: Number, default: null },
    responseBody: { type: mongoose.Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true, versionKey: false }
);

// Una sola fila por usuario y clave
idempotencyKeySchema.index({ user: 1, key: 1 }, { unique: true });
// MongoDB borra sola las filas caducadas
idempotencyKeySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('IdempotencyKey', idempotencyKeySchema, 'idempotency_keys');
