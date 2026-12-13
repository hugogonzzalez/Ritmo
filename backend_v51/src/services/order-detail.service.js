const AppError = require('../utils/app-error');
const orderRepository = require('../repositories/order.repository');
const orderItemRepository = require('../repositories/order-item.repository');
const bookingRepository = require('../repositories/booking.repository');
const paymentRepository = require('../repositories/payment.repository');

const redondear = (cantidad) => Math.round(cantidad * 100) / 100;

// Detalle de un pedido del usuario: sesiones, reservas y estado del pago
const obtenerPedido = async (usuarioId, orderId) => {
  const pedido = await orderRepository.findOneOfUser(orderId, usuarioId);
  if (!pedido) throw new AppError('Pedido no encontrado', 404);

  const lineas = await orderItemRepository.findByOrder(pedido._id);
  const reservas = await bookingRepository.findByOrderId(pedido._id);
  const [pago] = await paymentRepository.findByOrderIds([pedido._id]);

  return {
    orderId: pedido._id,
    orderNumber: pedido.orderNumber,
    amount: pedido.amount,
    status: pedido.status,
    createdAt: pedido.createdAt,
    paymentStatus: pago?.status ?? null,
    paymentMethod: pago?.method ?? null,
    bookingExpiresAt: reservas[0]?.expiresAt ?? null,
    bookings: reservas.map((reserva) => ({
      bookingId: reserva._id,
      bookingNumber: reserva.bookingNumber,
      status: reserva.status,
      quantity: reserva.quantity,
      totalPrice: reserva.totalPrice
    })),
    items: lineas.map((linea) => ({
      variantName: linea.variantId?.name ?? null,
      concertTitle: linea.performanceId?.concertId?.title ?? 'Sesión no disponible',
      startsAt: linea.performanceId?.startsAt ?? null,
      city: linea.performanceId?.city ?? null,
      quantity: linea.quantity,
      unitPrice: linea.price,
      subtotal: redondear(linea.price * linea.quantity)
    }))
  };
};

module.exports = { obtenerPedido };
