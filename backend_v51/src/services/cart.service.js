const AppError = require('../utils/app-error');
const variantRepository = require('../repositories/variant.repository');
const cartRepository = require('../repositories/cart.repository');
const cartItemRepository = require('../repositories/cart-item.repository');

// Máximo de entradas de un mismo tipo dentro del carrito
const MAX_POR_ENTRADA = 10;

// Veces que se reintenta un cambio si otra petición modificó el carrito a la vez
const MAX_INTENTOS = 3;

// Entradas que todavía se pueden vender de este tipo: cantidad - vendidas
const restantesVariante = (variante) => Math.max(0, variante.quantity - variante.sold);

// Plazas que todavía quedan en la sesión: aforo - reservadas - vendidas
const restantesSesion = (sesion) => sesion.capacity - sesion.bookedParticipants - sesion.reservedParticipants;

// Solo cuentan las líneas cuya entrada, sesión y concierto siguen existiendo
const filasValidas = (filas) =>
  filas.filter((fila) => fila.variant?.performanceId?.concertId && fila.variant.performanceId.concertId.isActive !== false);

const redondear = (cantidad) => Math.round(cantidad * 100) / 100;

// Formato que sale de la API. Los totales se calculan aquí, nunca con datos del frontend.
const formatear = (cart, filas) => {
  const items = filasValidas(filas).map((fila) => {
    const variante = fila.variant;
    const sesion = variante.performanceId;
    const concierto = sesion.concertId;
    return {
      _id: fila._id,
      variantId: variante._id,
      variantName: variante.name,
      performanceId: sesion._id,
      quantity: fila.quantity,
      unitPrice: variante.price,
      subtotal: redondear(variante.price * fila.quantity),
      available: restantesVariante(variante),
      city: sesion.city,
      startsAt: sesion.startsAt,
      concertId: concierto._id,
      concertTitle: concierto.title,
      concertSlug: concierto.slug,
      concertImage: concierto.images?.[0] ?? null
    };
  });

  return {
    cartId: cart._id,
    items,
    totalItems: items.reduce((suma, item) => suma + item.quantity, 0),
    total: redondear(items.reduce((suma, item) => suma + item.subtotal, 0))
  };
};

// Guarda en la colección cart el número de entradas actual
const recalcularTotal = async (cartId) => {
  const filas = filasValidas(await cartItemRepository.findByCart(cartId));
  const totalItems = filas.reduce((suma, fila) => suma + fila.quantity, 0);
  await cartRepository.updateTotalItems(cartId, totalItems);
};

const cargarCarrito = async (usuarioId) => {
  const cart = await cartRepository.findOrCreateByUser(usuarioId);
  const filas = await cartItemRepository.findByCart(cart._id);
  return formatear(cart, filas);
};

const validarCantidad = (cantidad) => {
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_POR_ENTRADA) {
    throw new AppError(`La cantidad debe estar entre 1 y ${MAX_POR_ENTRADA}`, 400);
  }
};

// Carga la entrada con su sesión y comprueba que se puede vender (sesión activa, programada y futura)
const cargarVendible = async (variantId) => {
  const variante = await variantRepository.findWithPerformance(variantId);
  const sesion = variante?.performanceId;

  if (!variante || !variante.isActive || !sesion || !sesion.concertId || sesion.concertId.isActive === false) {
    throw new AppError('La entrada no está disponible', 404);
  }
  if (!sesion.isActive || sesion.status !== 'scheduled' || new Date(sesion.startsAt) <= new Date()) {
    throw new AppError('La sesión no está disponible', 409);
  }

  return variante;
};

// Comprueba que haya entradas de este tipo y plazas en la sesión (sin reservar: la reserva real se hace en el checkout)
const comprobarDisponibles = (variante, cantidad) => {
  const quedanEntradas = restantesVariante(variante);
  if (cantidad > quedanEntradas) {
    throw new AppError(`No quedan suficientes entradas de ${variante.name}. Quedan ${quedanEntradas}`, 409);
  }

  const quedanPlazas = restantesSesion(variante.performanceId);
  if (cantidad > quedanPlazas) {
    throw new AppError('No quedan plazas suficientes en esta sesión', 409);
  }
};

// Cambia el carrito con control de versión:
// 1. Lee el carrito y su versión, y valida el cambio con los datos actuales.
// 2. Sube la versión solo si nadie cambió el carrito desde la lectura.
// 3. Si subió, aplica el cambio. Si no, vuelve a leer y reintenta (máximo MAX_INTENTOS).
const mutarCarrito = async (usuarioId, preparar) => {
  for (let intento = 1; intento <= MAX_INTENTOS; intento += 1) {
    const cart = await cartRepository.findOrCreateByUser(usuarioId);
    const aplicar = await preparar(cart);

    const subida = await cartRepository.incrementVersionIfMatches(cart._id, cart.version);
    if (subida) {
      await aplicar();
      await recalcularTotal(cart._id);
      return cargarCarrito(usuarioId);
    }
  }

  throw new AppError('El carrito se está modificando. Inténtalo de nuevo', 409);
};

const obtener = (usuarioId) => cargarCarrito(usuarioId);

const agregar = (usuarioId, { variantId, quantity = 1 }) => {
  validarCantidad(quantity);

  return mutarCarrito(usuarioId, async (cart) => {
    const variante = await cargarVendible(variantId);

    const existente = await cartItemRepository.findByCartAndVariant(cart._id, variantId);

    // Si la entrada ya está en el carrito, se suma a la cantidad que había (no se duplica la línea)
    const cantidadFinal = (existente?.quantity ?? 0) + quantity;
    if (cantidadFinal > MAX_POR_ENTRADA) {
      throw new AppError(`Máximo ${MAX_POR_ENTRADA} entradas de cada tipo en el carrito`, 400);
    }
    comprobarDisponibles(variante, cantidadFinal);

    return async () => {
      if (existente) {
        await cartItemRepository.updateQuantity(existente._id, cantidadFinal);
      } else {
        await cartItemRepository.create({ cart: cart._id, variant: variantId, quantity: cantidadFinal });
      }
    };
  });
};

const actualizar = (usuarioId, itemId, quantity) => {
  validarCantidad(quantity);

  return mutarCarrito(usuarioId, async (cart) => {
    const item = await cartItemRepository.findByIdAndCart(itemId, cart._id);
    if (!item) throw new AppError('Esa entrada no está en tu carrito', 404);

    const variante = await cargarVendible(item.variant);
    comprobarDisponibles(variante, quantity);

    return () => cartItemRepository.updateQuantity(item._id, quantity);
  });
};

const quitar = (usuarioId, itemId) =>
  mutarCarrito(usuarioId, async (cart) => {
    const item = await cartItemRepository.findByIdAndCart(itemId, cart._id);
    if (!item) throw new AppError('Esa entrada no está en tu carrito', 404);

    return async () => {
      await cartItemRepository.deleteByIdAndCart(itemId, cart._id);
    };
  });

const vaciar = (usuarioId) =>
  mutarCarrito(usuarioId, async (cart) => async () => {
    await cartItemRepository.deleteByCart(cart._id);
    await cartRepository.updateTotalItems(cart._id, 0);
  });

module.exports = { obtener, agregar, actualizar, quitar, vaciar };
