const bookingService = require('../services/booking.service');

// GET /api/bookings/me
const listarMias = async (req, res, next) => {
  try {
    const data = await bookingService.listarMias(req.user.id);
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// GET /api/bookings/me/:bookingId
const detalleMia = async (req, res, next) => {
  try {
    const data = await bookingService.detalleMia(req.user.id, req.params.bookingId);
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// GET /api/bookings?page=1&limit=10&search=&status=&sort= (solo admin)
const listarTodas = async (req, res, next) => {
  try {
    const resultado = await bookingService.listarTodas(req.query);
    return res.json({ success: true, data: resultado.data, pagination: resultado.pagination });
  } catch (error) {
    return next(error);
  }
};

module.exports = { listarMias, detalleMia, listarTodas };
