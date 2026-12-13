const express = require('express');
const { body, param } = require('express-validator');
const cartController = require('../controllers/cart.controller');
const validateRequest = require('../middlewares/validation.middleware');
const { authenticate } = require('../middlewares/authentication.middleware');
const idempotency = require('../middlewares/idempotency.middleware');

const router = express.Router();

const itemIdValidation = param('id').isMongoId().withMessage('id must be a valid MongoId');
const cantidadValidation = body('quantity')
  .isInt({ min: 1, max: 10 })
  .withMessage('quantity must be an integer between 1 and 10')
  .toInt();

// Todas las rutas del carrito exigen sesión
router.use(authenticate);

router.get('/', cartController.obtener);
// Idempotency-Key: si el mismo clic llega dos veces, solo se suma una vez
router.post(
  '/items',
  idempotency,
  body('variantId').isMongoId().withMessage('variantId must be a valid MongoId'),
  body('quantity').optional().isInt({ min: 1, max: 10 }).withMessage('quantity must be an integer between 1 and 10').toInt(),
  validateRequest,
  cartController.agregar
);
router.put('/items/:id', itemIdValidation, cantidadValidation, validateRequest, cartController.actualizar);
router.delete('/items/:id', itemIdValidation, validateRequest, cartController.quitar);
router.delete('/clear', cartController.vaciar);

module.exports = router;
