const AppError = require('../utils/app-error');
const bookingRepository = require('../repositories/booking.repository');
const { obtenerPedido } = require('./order-detail.service');

// Reservas del propio usuario (para su perfil), con el estado de su pago
const listarMias = async (usuarioId) => {
  const reservas = await bookingRepository.findByUser(usuarioId);
  return reservas.map((reserva) => ({
    bookingId: reserva._id,
    bookingNumber: reserva.bookingNumber,
    orderId: reserva.orderId,
    concertTitle: reserva.concertTitle,
    variantName: reserva.variantName,
    city: reserva.performanceId?.city ?? null,
    startsAt: reserva.performanceSnapshot?.startsAt ?? null,
    quantity: reserva.quantity,
    unitPrice: reserva.unitPrice,
    totalPrice: reserva.totalPrice,
    status: reserva.status,
    expiresAt: reserva.expiresAt ?? null,
    createdAt: reserva.createdAt,
    paymentStatus: reserva.paymentId?.status ?? null,
    paymentMethod: reserva.paymentId?.method ?? null
  }));
};

// Detalle de una reserva concreta del usuario (con las líneas de su pedido)
const detalleMia = async (usuarioId, bookingId) => {
  const reserva = await bookingRepository.findOneOfUser(bookingId, usuarioId);
  if (!reserva) throw new AppError('Reserva no encontrada', 404);
  return obtenerPedido(usuarioId, reserva.orderId);
};

// Listado paginado de todas las reservas (dashboard del admin)
const listarTodas = async (query = {}) => {
  const resultado = await bookingRepository.findPage(query);
  return {
    data: resultado.data.map((reserva) => ({
      bookingId: reserva._id,
      bookingNumber: reserva.bookingNumber,
      orderId: reserva.orderId?._id ?? null,
      customerEmail: reserva.orderId?.user?.email ?? null,
      orderStatus: reserva.orderId?.status ?? null,
      concertTitle: reserva.concertTitle,
      quantity: reserva.quantity,
      amount: reserva.totalPrice,
      status: reserva.status,
      createdAt: reserva.createdAt
    })),
    pagination: resultado.pagination
  };
};

module.exports = { listarMias, detalleMia, listarTodas };
