const Payment = require('../models/payment.model');

class PaymentRepository {
  async create(datos, session) {
    const [pago] = await Payment.create([datos], { session });
    return pago;
  }

  findByOrderId(orderId, session) {
    return Payment.findOne({ orderId }).session(session ?? null);
  }

  findByOrderIds(ids) {
    return Payment.find({ orderId: { $in: ids } }).lean();
  }

  // Pendiente de pago del pedido (si caduca, pasa a fallido)
  failIfPending(orderId, mensaje, session) {
    return Payment.updateOne(
      { orderId, status: { $in: ['pending', 'processing'] } },
      { $set: { status: 'failed', errorMessage: mensaje } },
      { session }
    );
  }
}

module.exports = new PaymentRepository();
