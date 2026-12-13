const express = require('express');
const orderController = require('../controllers/order.controller');
const { authenticate } = require('../middlewares/authentication.middleware');
const { authorizeRoles } = require('../middlewares/authorization.middleware');
const { ADMIN_ROLE } = require('../utils/role.util');

const router = express.Router();

router.get('/', authenticate, authorizeRoles(ADMIN_ROLE), orderController.listarParaAdmin);

module.exports = router;
