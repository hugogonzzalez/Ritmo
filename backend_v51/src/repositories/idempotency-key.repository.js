const IdempotencyKey = require('../models/idempotency-key.model');

class IdempotencyKeyRepository {
  findByUserAndKey(usuarioId, key) {
    return IdempotencyKey.findOne({ user: usuarioId, key }).lean();
  }

  create(datos) {
    return IdempotencyKey.create(datos);
  }

  markCompleted(reciboId, responseStatus, responseBody, expiresAt) {
    return IdempotencyKey.updateOne(
      { _id: reciboId },
      { status: 'completed', responseStatus, responseBody, expiresAt }
    );
  }

  remove(reciboId) {
    return IdempotencyKey.deleteOne({ _id: reciboId });
  }
}

module.exports = new IdempotencyKeyRepository();
