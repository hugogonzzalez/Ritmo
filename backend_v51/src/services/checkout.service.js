const crypto = require('node:crypto');
const AppError = require('../utils/app-error');
const { ejecutarTransaccion } = require('../utils/transaction.util');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cart-item.repository');
const performanceRepository = require('../repositories/performance.repository');
const variantRepository = require('../repositories/variant.repository');
const orderRepository = require('../repositories/order.repository');
const orderItemRepository = require('../repositories/order-item.repository');
const paymentRepository = require('../repositories/payment.repository');
const bookingRepository = require('../repositories/booking.repository');
const Booking = require('../models/booking.model');
const Order = require('../models/order.model');
const User = require('../models/user.model');

// Minutos que tiene el cliente para pagar antes de que la reserva caduque
const MINUTOS_PARA_PAGAR = 15;
// Reservas caducadas que se procesan en cada pasada del temporizador
const LOTE_CADUCIDAD = 100;

const redondear = (cantidad) => Math.round(cantidad * 100) / 100;

const numeroAleatorio = (prefijo) =>
  `${prefijo}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

// Idempotency-Key obligatoria (16 a 128 caracteres), igual que en el código de referencia
const validarClaveIdempotencia = (clave) => {
  if (typeof clave !== 'string' || clave.trim().length < 16 || clave.trim().length > 128) {
    throw new AppError('Se necesita una cabecera Idempotency-Key válida', 422);
  }
  return clave.trim();
};

// Resultado de un pedido ya creado: pedido, pago y reservas
const resultadoDelPedido = async (pedido, session) => ({
  orderId: pedido._id,
  orderNumber: pedido.orderNumber,
  amount: pedido.amount,
  status: pedido.status,
  payment: await paymentRepository.findByOrderId(pedido._id, session),
  bookings: await bookingRepository.findByOrderId(pedido._id, session)
});

// Convierte el carrito en pedido, pago y reservas. Todo en una única transacción.
const checkout = async (usuarioId, claveIdempotencia) => {
  const clave = validarClaveIdempotencia(claveIdempotencia);

  try {
    return await ejecutarTransaccion(async (session) => {
      // 1. Usuario activo
      const usuario = await User.findOne({ _id: usuarioId, status: 'active', isActive: true, deletedAt: null }).session(session);
      if (!usuario) throw new AppError('El usuario no está activo', 403);

      // 2. Si ya existe un pedido con esta clave, se devuelve el mismo (no se cobra dos veces)
      const existente = await orderRepository.findByIdempotencyKey(usuarioId, clave, session);
      if (existente) return resultadoDelPedido(existente, session);

      // 3. Carrito y sesiones
      const carrito = await cartRepository.findByUser(usuarioId, session);
      const filas = carrito ? await cartItemRepository.findByCart(carrito._id, session) : [];
      const lineas = filas.filter((fila) => fila.variant?.performanceId?.concertId && fila.variant.performanceId.concertId.isActive !== false);
      if (lineas.length === 0) throw new AppError('El carrito está vacío', 400);

      const ahora = new Date();
      const expiraEn = new Date(ahora.getTime() + MINUTOS_PARA_PAGAR * 60 * 1000);
      const detalle = [];

      // 4. Por cada línea: descuenta entradas del tipo elegido y reserva plazas de su sesión (ambas atómicas)
      for (const fila of lineas) {
        const variante = fila.variant;
        const sesion = variante.performanceId;
        const concierto = sesion.concertId;

        const stock = await variantRepository.reserveStock(variante._id, fila.quantity, session);
        if (stock.matchedCount === 0) {
          throw new AppError(`No quedan suficientes entradas de ${variante.name}`, 409);
        }

        const reservada = await performanceRepository.reserveParticipants(sesion._id, fila.quantity, ahora, session);
        if (!reservada) {
          throw new AppError(`No hay plazas suficientes para ${concierto.title} (${sesion.city})`, 409);
        }

        detalle.push({
          variantId: variante._id,
          variantName: variante.name,
          performanceId: sesion._id,
          concertId: concierto._id,
          concertTitle: concierto.title,
          startsAt: sesion.startsAt,
          endsAt: sesion.endsAt,
          price: variante.price,
          quantity: fila.quantity,
          subtotal: redondear(variante.price * fila.quantity)
        });
      }

      const total = redondear(detalle.reduce((suma, linea) => suma + linea.subtotal, 0));

      // 5. Pedido (pending)
      const pedido = await orderRepository.create(
        { orderNumber: numeroAleatorio('ORD'), idempotencyKey: clave, user: usuarioId, amount: total, status: 'pending' },
        session
      );

      // 6. Líneas del pedido
      await orderItemRepository.createMany(
        detalle.map((linea) => ({
          orderId: pedido._id,
          variantId: linea.variantId,
          performanceId: linea.performanceId,
          quantity: linea.quantity,
          price: linea.price
        })),
        session
      );

      // 7. Pago (pending, método Stripe)
      const pago = await paymentRepository.create(
        { orderId: pedido._id, user: usuarioId, amount: total, status: 'pending', method: 'stripe' },
        session
      );

      // 8. Una reserva por línea, pendiente de pago y con plazo
      for (const linea of detalle) {
        await bookingRepository.create(
          {
            bookingNumber: numeroAleatorio('BKG'),
            orderId: pedido._id,
            paymentId: pago._id,
            user: usuarioId,
            concertId: linea.concertId,
            concertTitle: linea.concertTitle,
            variantId: linea.variantId,
            variantName: linea.variantName,
            performanceId: linea.performanceId,
            performanceSnapshot: { startsAt: linea.startsAt, endsAt: linea.endsAt, price: linea.price },
            quantity: linea.quantity,
            unitPrice: linea.price,
            totalPrice: linea.subtotal,
            status: 'pending_payment',
            expiresAt: expiraEn
          },
          session
        );
      }

      // 9. El carrito se vacía porque ya tiene pedido
      await cartItemRepository.deleteByCart(carrito._id, session);
      await cartRepository.updateTotalItems(carrito._id, 0, session);

      return { ...(await resultadoDelPedido(pedido, session)), expiresAt: expiraEn };
    });
  } catch (error) {
    // Si otra petición con la misma clave llegó a la vez, se devuelve el pedido que ya se creó
    if (error.code === 11000) {
      const existente = await orderRepository.findByIdempotencyKey(usuarioId, clave);
      if (existente) return resultadoDelPedido(existente);
    }
    throw error;
  }
};

// Confirma el pago de un pedido. Lo llamará el webhook de Stripe cuando esté conectado.
// 1. Si el pago ya está cobrado, no hace nada (idempotencia).
// 2. Pago y pedido pasan a pagados; las plazas pasan de reservadas a vendidas; las reservas, a confirmadas.
const confirmarPago = async (orderId, transactionId) => {
  return ejecutarTransaccion(async (session) => {
    const pago = await paymentRepository.findByOrderId(orderId, session);
    if (!pago) throw new AppError('Pago no encontrado', 404);
    if (pago.status === 'paid' || pago.status === 'completed') return { success: true, alreadyProcessed: true };
    if (!['pending', 'processing'].includes(pago.status)) {
      throw new AppError('El pago no se puede confirmar en su estado actual', 409);
    }

    const pedido = await Order.findById(orderId).session(session);
    if (!pedido) throw new AppError('Pedido no encontrado', 404);

    const reservas = await Booking.find({ orderId }).session(session);
    if (reservas.length === 0) throw new AppError('El pedido no tiene reservas', 409);

    const ahora = new Date();
    for (const reserva of reservas) {
      if (reserva.status !== 'pending_payment' || reserva.expiresAt <= ahora) {
        throw new AppError('La reserva ha caducado', 409);
      }

      const sesion = await performanceRepository.confirmParticipants(reserva.performanceId, reserva.quantity, session);
      if (!sesion) throw new AppError('No se pudieron confirmar las plazas reservadas', 409);

      reserva.status = 'confirmed';
      await reserva.save({ session });
    }

    pago.status = 'paid';
    pago.transactionId = transactionId;
    await pago.save({ session });

    pedido.status = 'paid';
    await pedido.save({ session });

    return { success: true, alreadyProcessed: false };
  });
};

// Simulación del pago para probar sin Stripe (solo fuera de producción).
// Sustituye a la llamada del webhook: genera un id de transacción falso y llama a confirmarPago.
const simularPago = async (usuarioId, orderId) => {
  const pedido = await orderRepository.findOneOfUser(orderId, usuarioId);
  if (!pedido) throw new AppError('Pedido no encontrado', 404);

  return confirmarPago(pedido._id, numeroAleatorio('SIM'));
};

// Caduca las reservas pendientes cuyo plazo ha vencido, libera sus plazas y cancela el pedido y el pago.
const expirarReservasPendientes = async () => {
  return ejecutarTransaccion(async (session) => {
    const ahora = new Date();
    const candidatas = await Booking.find({ status: 'pending_payment', expiresAt: { $type: 'date', $lte: ahora } })
      .sort({ expiresAt: 1 })
      .limit(LOTE_CADUCIDAD)
      .session(session);

    const pedidos = new Set();
    let caducadas = 0;

    for (const candidata of candidatas) {
      const reserva = await Booking.findOneAndUpdate(
        { _id: candidata._id, status: 'pending_payment', expiresAt: { $type: 'date', $lte: ahora } },
        { $set: { status: 'expired' } },
        { new: true, session }
      );
      if (!reserva) continue;

      const sesion = await performanceRepository.releaseParticipants(reserva.performanceId, reserva.quantity, session);
      if (!sesion) throw new AppError('No se pudieron liberar las plazas reservadas', 409);
      await variantRepository.releaseStock(reserva.variantId, reserva.quantity, session);

      pedidos.add(String(reserva.orderId));
      caducadas += 1;
    }

    for (const orderId of pedidos) {
      const quedaPendiente = await Booking.exists({ orderId, status: 'pending_payment' }).session(session);
      if (!quedaPendiente) {
        await Order.updateOne({ _id: orderId, status: 'pending' }, { $set: { status: 'cancelled' } }, { session });
        await paymentRepository.failIfPending(orderId, 'La reserva ha caducado', session);
      }
    }

    return { expiredCount: caducadas };
  });
};

module.exports = { checkout, confirmarPago, simularPago, expirarReservasPendientes, MINUTOS_PARA_PAGAR };
