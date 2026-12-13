const OrderItem = require('../models/order-item.model');

class OrderItemRepository {
  createMany(lineas, session) {
    return OrderItem.insertMany(lineas, { session });
  }

  // Líneas de un pedido con la sesión y el concierto (para mostrar el detalle)
  findByOrder(orderId) {
    return OrderItem.find({ orderId })
      .sort({ createdAt: 1 })
      .populate({ path: 'variantId', select: 'name' })
      .populate({
        path: 'performanceId',
        select: 'startsAt endsAt city price concertId',
        populate: { path: 'concertId', select: 'title' }
      })
      .lean();
  }

  // Líneas sin populate: sesión y cantidad (para reservas y liberaciones)
  findLines(orderId, session) {
    return OrderItem.find({ orderId }).select('performanceId quantity price').session(session ?? null).lean();
  }
}

module.exports = new OrderItemRepository();
