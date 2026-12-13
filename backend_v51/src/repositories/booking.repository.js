const Booking = require('../models/booking.model');
const Order = require('../models/order.model');
const User = require('../models/user.model');
const { parseListParams, runPaginatedQuery, escapeRegex } = require('../utils/admin-list.util');

// Criterios de orden permitidos para el listado de reservas
const BOOKING_SORT = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  amount_desc: { totalPrice: -1 },
  amount_asc: { totalPrice: 1 }
};
const BOOKING_STATUSES = ['pending_payment', 'confirmed', 'cancelled', 'completed', 'expired'];

class BookingRepository {
  async create(datos, session) {
    const [reserva] = await Booking.create([datos], { session });
    return reserva;
  }

  // Reservas de un pedido concreto
  findByOrderId(orderId, session) {
    return Booking.find({ orderId }).session(session ?? null).lean();
  }

  findByOrderIds(ids) {
    return Booking.find({ orderId: { $in: ids } }).sort({ createdAt: -1 }).lean();
  }

  // Reservas del propio usuario, con su pago
  findByUser(usuarioId) {
    return Booking.find({ user: usuarioId })
      .sort({ createdAt: -1 })
      .populate({ path: 'paymentId', select: 'status method transactionId' })
      .populate({ path: 'performanceId', select: 'city startsAt' })
      .lean();
  }

  findOneOfUser(bookingId, usuarioId) {
    return Booking.findOne({ _id: bookingId, user: usuarioId })
      .populate({ path: 'paymentId', select: 'status method transactionId' })
      .populate({ path: 'performanceId', select: 'city startsAt' })
      .lean();
  }

  // Listado del panel de admin: estado, email del cliente (a través del pedido), orden y paginación
  async findPage(query) {
    const { page, limit, search, sort } = parseListParams(query, BOOKING_SORT, 'newest');
    let filtroPedido = {};

    if (search) {
      const usuarios = await User.find({ email: { $regex: escapeRegex(search), $options: 'i' } }).select('_id').lean();
      const pedidos = await Order.find({ user: { $in: usuarios.map((usuario) => usuario._id) } }).select('_id').lean();
      filtroPedido = { orderId: { $in: pedidos.map((pedido) => pedido._id) } };
    }

    const filter = {
      ...(BOOKING_STATUSES.includes(query.status) ? { status: query.status } : {}),
      ...filtroPedido
    };

    return runPaginatedQuery({
      model: Booking,
      filter,
      sort,
      page,
      limit,
      populate: (q) => q.populate({ path: 'orderId', select: 'user status', populate: { path: 'user', select: 'email' } })
    });
  }
}

module.exports = new BookingRepository();
