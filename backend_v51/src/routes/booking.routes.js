const express = require('express');
const { param } = require('express-validator');
const bookingController = require('../controllers/booking.controller');
const validateRequest = require('../middlewares/validation.middleware');
const { authenticate } = require('../middlewares/authentication.middleware');
const { authorizeRoles } = require('../middlewares/authorization.middleware');
const { ADMIN_ROLE } = require('../utils/role.util');

const router = express.Router();

router.use(authenticate);
router.get('/me', bookingController.listarMias);
router.get('/me/:bookingId', param('bookingId').isMongoId().withMessage('bookingId must be a valid MongoId'), validateRequest, bookingController.detalleMia);
router.get('/', authorizeRoles(ADMIN_ROLE), bookingController.listarTodas);

module.exports = router;
