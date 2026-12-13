const orderService = require('../services/order.service');

// GET /api/orders?page=1&limit=10&search=&status=&sort= (solo admin)
const listarParaAdmin = async (req, res, next) => {
  try {
    const resultado = await orderService.listarParaAdmin(req.query);
    return res.json({ success: true, data: resultado.data, pagination: resultado.pagination });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listarParaAdmin };
