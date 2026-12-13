const paymentService = require('../services/payment.service');

// POST /api/payments/:orderId/intent
const intent = async (req, res, next) => {
  try {
    const data = await paymentService.crearIntent(req.params.orderId, req.user.id);
    return res.status(200).json({ success: true, message: 'Intento de pago listo', data });
  } catch (error) {
    return next(error);
  }
};

// POST /api/payments/:orderId/confirm
const confirmar = async (req, res, next) => {
  try {
    const data = await paymentService.confirmar(req.params.orderId, req.user.id);
    return res.status(200).json({ success: true, message: 'Pago confirmado', data });
  } catch (error) {
    return next(error);
  }
};

module.exports = { intent, confirmar };
