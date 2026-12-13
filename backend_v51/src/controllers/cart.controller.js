const cartService = require('../services/cart.service');

// GET /api/cart
const obtener = async (req, res, next) => {
  try {
    const data = await cartService.obtener(req.user.id);
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// POST /api/cart/items
const agregar = async (req, res, next) => {
  try {
    const data = await cartService.agregar(req.user.id, req.body);
    return res.status(201).json({ success: true, message: 'Entrada añadida al carrito', data });
  } catch (error) {
    return next(error);
  }
};

// PUT /api/cart/items/:id
const actualizar = async (req, res, next) => {
  try {
    const data = await cartService.actualizar(req.user.id, req.params.id, req.body.quantity);
    return res.json({ success: true, message: 'Cantidad actualizada', data });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/cart/items/:id
const quitar = async (req, res, next) => {
  try {
    const data = await cartService.quitar(req.user.id, req.params.id);
    return res.json({ success: true, message: 'Entrada quitada del carrito', data });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/cart/clear
const vaciar = async (req, res, next) => {
  try {
    const data = await cartService.vaciar(req.user.id);
    return res.json({ success: true, message: 'Carrito vaciado', data });
  } catch (error) {
    return next(error);
  }
};

module.exports = { obtener, agregar, actualizar, quitar, vaciar };
