const express = require('express');
const { param } = require('express-validator');
const checkoutController = require('../controllers/checkout.controller');
const validateRequest = require('../middlewares/validation.middleware');
const { authenticate } = require('../middlewares/authentication.middleware');

const router = express.Router();

const orderIdValidation = param('orderId').isMongoId().withMessage('orderId must be a valid MongoId');

router.use(authenticate);
router.post('/', checkoutController.checkout);
router.get('/:orderId', orderIdValidation, validateRequest, checkoutController.obtener);

// Sustituto del webhook de Stripe mientras no esté conectado. No existe en producción.
if (process.env.NODE_ENV !== 'production') {
  router.post('/:orderId/simulate-payment', orderIdValidation, validateRequest, checkoutController.simularPago);
}

module.exports = router;
