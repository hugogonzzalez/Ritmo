const checkoutService = require('../services/checkout.service');
const orderDetailService = require('../services/order-detail.service');

// POST /api/checkout (cabecera Idempotency-Key obligatoria)
const checkout = async (req, res, next) => {
  try {
    const data = await checkoutService.checkout(req.user.id, req.get('Idempotency-Key'));
    return res.status(201).json({ success: true, message: 'Pedido creado. Pendiente de pago', data });
  } catch (error) {
    return next(error);
  }
};

// GET /api/checkout/:orderId
const obtener = async (req, res, next) => {
  try {
    const data = await orderDetailService.obtenerPedido(req.user.id, req.params.orderId);
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// POST /api/checkout/:orderId/simulate-payment (solo fuera de producción)
const simularPago = async (req, res, next) => {
  try {
    const data = await checkoutService.simularPago(req.user.id, req.params.orderId);
    return res.json({ success: true, message: 'Pago simulado y confirmado', data });
  } catch (error) {
    return next(error);
  }
};

module.exports = { checkout, obtener, simularPago };
