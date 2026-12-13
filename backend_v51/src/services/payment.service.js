const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Stripe = require('stripe');
const AppError = require('../utils/app-error');
const Order = require('../models/order.model');
const Booking = require('../models/booking.model');
const Payment = require('../models/payment.model');
const orderRepository = require('../repositories/order.repository');
const paymentRepository = require('../repositories/payment.repository');
// Reutilizamos la confirmación que ya existe: aquí solo se comprueba que Stripe haya cobrado
const { confirmarPago } = require('./checkout.service');

const MONEDA = 'eur';

// Cliente de Stripe: se crea al usarlo, así la API arranca aunque no haya clave
let clienteStripe = null;
const obtenerStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new AppError('Stripe no está configurado en el servidor', 503);
  if (!clienteStripe) clienteStripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return clienteStripe;
};

const validarId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new AppError('Id de pedido no válido', 422);
};

// Stripe trabaja en céntimos; el pedido guarda euros
const aCentimos = (importe) => {
  const centimos = Math.round(Number(importe) * 100);
  if (!Number.isSafeInteger(centimos) || centimos <= 0) {
    throw new AppError('El importe del pedido no es válido para pagar', 422);
  }
  return centimos;
};

// El intento de Stripe debe ser de este pedido, de este usuario y por este importe
const validarIntent = (intent, pedidoId, usuarioId, centimos) => {
  if (
    intent.amount !== centimos ||
    intent.currency !== MONEDA ||
    intent.metadata?.orderId !== String(pedidoId) ||
    intent.metadata?.userId !== String(usuarioId)
  ) {
    throw new AppError('El intento de pago de Stripe no corresponde a este pedido', 409);
  }
};

const obtenerSecreto = (intent) => {
  if (typeof intent.client_secret !== 'string' || intent.client_secret.length === 0) {
    throw new AppError('Stripe no devolvió el secreto del pago', 502);
  }
  return intent.client_secret;
};

// Pedido del usuario y su pago (mismos repositorios que ya usa el checkout)
const buscarPedidoYPago = async (orderId, usuarioId) => {
  validarId(orderId);
  const pedido = await orderRepository.findOneOfUser(orderId, usuarioId);
  if (!pedido) throw new AppError('Pedido no encontrado', 404);

  const pago = await paymentRepository.findByOrderId(pedido._id);
  if (!pago) throw new AppError('Pago no encontrado', 404);

  return { pedido, pago };
};

// ¿Siguen vivas las reservas del pedido? Viva = pendiente de pago y sin caducar
const reservasVivas = async (pedidoId) => {
  const reservas = await Booking.find({ orderId: pedidoId }).lean();
  const ahora = new Date();
  return reservas.length > 0 && reservas.every((reserva) => reserva.status === 'pending_payment' && reserva.expiresAt > ahora);
};

// POST /payments/:orderId/intent: crea o reutiliza el único PaymentIntent del pedido
const crearIntent = async (orderId, usuarioId) => {
  const { pedido, pago } = await buscarPedidoYPago(orderId, usuarioId);

  if (pedido.status !== 'pending') throw new AppError('El pedido no está pendiente de pago', 409);
  if (!['pending', 'processing'].includes(pago.status)) {
    throw new AppError('El pago no puede iniciarse en su estado actual', 409);
  }

  const centimos = aCentimos(pedido.amount);
  if (aCentimos(pago.amount) !== centimos) throw new AppError('El importe del pedido y del pago no coinciden', 409);

  const stripe = obtenerStripe();

  // Ya hay un intento para este pedido: se reutiliza, nunca se crea otro
  if (pago.stripePaymentIntentId) {
    const existente = await stripe.paymentIntents.retrieve(pago.stripePaymentIntentId);
    validarIntent(existente, pedido._id, usuarioId, centimos);

    // Ya se cobró antes (el usuario cerró la página sin confirmar): el frontend solo debe confirmar
    if (existente.status === 'succeeded') return { alreadyPaid: true };
    if (existente.status === 'canceled') {
      throw new AppError('El intento de pago fue cancelado y no se puede reutilizar', 409);
    }

    if (!(await reservasVivas(pedido._id))) {
      throw new AppError('La reserva ha caducado. Vuelve a la tienda para comprar otra vez', 409);
    }
    return { client_secret: obtenerSecreto(existente) };
  }

  // Antes de cobrar: si la reserva ya caducó, no se crea ningún cobro
  if (!(await reservasVivas(pedido._id))) {
    throw new AppError('La reserva ha caducado. Vuelve a la tienda para comprar otra vez', 409);
  }

  // Clave de idempotencia guardada en el pago: si la petición se repite, Stripe devuelve el mismo intento
  await Payment.updateOne(
    { _id: pago._id, idempotencyKey: null },
    { $set: { idempotencyKey: crypto.randomUUID() } }
  );
  const pagoConClave = await Payment.findById(pago._id);

  const intent = await stripe.paymentIntents.create(
    {
      amount: centimos,
      currency: MONEDA,
      payment_method_types: ['card'],
      metadata: { orderId: String(pedido._id), userId: String(usuarioId) }
    },
    { idempotencyKey: pagoConClave.idempotencyKey }
  );
  validarIntent(intent, pedido._id, usuarioId, centimos);

  // Solo se guarda si nadie lo guardó antes (doble clic a la vez)
  const guardado = await Payment.findOneAndUpdate(
    { _id: pago._id, stripePaymentIntentId: null },
    { $set: { stripePaymentIntentId: intent.id, method: 'stripe' } },
    { new: true }
  );
  if (guardado) return { client_secret: obtenerSecreto(intent) };

  // Otra petición llegó antes: devolvemos el intento que quedó guardado
  const ganador = await Payment.findById(pago._id);
  const intentGanador = await stripe.paymentIntents.retrieve(ganador.stripePaymentIntentId);
  validarIntent(intentGanador, pedido._id, usuarioId, centimos);
  return { client_secret: obtenerSecreto(intentGanador) };
};

// La reserva caducó mientras se pagaba: se devuelve el cobro y el pedido se cancela
const devolverPago = async (intentId, pedidoId, pagoId) => {
  // La clave fija evita devolver dos veces si la petición se repite
  await obtenerStripe().refunds.create({ payment_intent: intentId }, { idempotencyKey: `refund-${intentId}` });
  await Payment.updateOne(
    { _id: pagoId, status: { $in: ['pending', 'processing'] } },
    { $set: { status: 'refunded', errorMessage: 'Reserva caducada antes de confirmar el pago: importe devuelto' } }
  );
  await Order.updateOne({ _id: pedidoId, status: 'pending' }, { $set: { status: 'cancelled' } });
};

// POST /payments/:orderId/confirm: solo confirma si Stripe dice que el cobro se ha completado
const confirmar = async (orderId, usuarioId) => {
  const { pedido, pago } = await buscarPedidoYPago(orderId, usuarioId);

  if (pago.status === 'paid' || pago.status === 'completed') {
    return { success: true, alreadyProcessed: true };
  }
  if (pedido.status !== 'pending' || !pago.stripePaymentIntentId) {
    throw new AppError('El pago no puede confirmarse en su estado actual', 409);
  }

  const centimos = aCentimos(pedido.amount);
  if (aCentimos(pago.amount) !== centimos) throw new AppError('El importe del pedido y del pago no coinciden', 409);

  const intent = await obtenerStripe().paymentIntents.retrieve(pago.stripePaymentIntentId);
  validarIntent(intent, pedido._id, usuarioId, centimos);
  if (intent.status !== 'succeeded') throw new AppError('El pago en Stripe todavía no se ha completado', 409);

  // Si la reserva caducó mientras se pagaba, no se puede confirmar: se devuelve el importe
  if (!(await reservasVivas(pedido._id))) {
    await devolverPago(intent.id, pedido._id, pago._id);
    throw new AppError('La reserva caducó antes de confirmar el pago. Te hemos devuelto el importe', 409);
  }

  // Flujo existente: reservas confirmadas, pago y pedido pasan a pagados
  return confirmarPago(pedido._id, intent.id);
};

module.exports = { crearIntent, confirmar };
