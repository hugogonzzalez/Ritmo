const express = require('express');
const paymentController = require('../controllers/payment.controller');
const { authenticate } = require('../middlewares/authentication.middleware');
const { authorizeRoles } = require('../middlewares/authorization.middleware');
const { USER_ROLE } = require('../utils/role.util');

const router = express.Router();

// Solo usuarios con rol USER pueden pagar
router.use(authenticate, authorizeRoles(USER_ROLE));
router.post('/:orderId/intent', paymentController.intent);
router.post('/:orderId/confirm', paymentController.confirmar);

module.exports = router;
